import { TaskService } from './taskService.js';
import { EventService } from './eventService.js';
import { ConflictService } from './conflictService.js';
import urllib from 'node:https';
import http from 'node:http';

export class CopilotService {
  private taskService = new TaskService();
  private eventService = new EventService();
  private conflictService = new ConflictService();

  async answerQuery(profileId: string, query: string): Promise<{ answer: string; citations: string[] }> {
    const tasks = this.taskService.getAll(profileId);
    const events = this.eventService.getAll(profileId);
    const conflicts = this.conflictService.detectEventConflicts(events);

    // Grounded snapshot of student context
    const contextSummary = {
      activeTasks: tasks
        .filter((t) => t.status !== 'done')
        .slice(0, 10)
        .map((t) => ({
          title: t.title,
          category: t.category,
          priority: t.priority,
          dueAt: t.dueAt,
          remainingMinutes: t.estimatedMinutes - t.completedMinutes,
        })),
      upcomingEvents: events.slice(0, 8).map((e) => ({
        title: e.title,
        category: e.category,
        startAt: e.startAt,
        endAt: e.endAt,
        location: e.location,
      })),
      detectedConflicts: conflicts.map((c) => c.title),
    };

    const apiKey = process.env.COVEXCODE_API_KEY;
    if (apiKey) {
      try {
        const answer = await this.queryCovexCode(query, contextSummary);
        return {
          answer,
          citations: contextSummary.activeTasks.map((t) => t.title),
        };
      } catch (err: any) {
        console.warn('Copilot live query failed, falling back to deterministic answer:', err.message);
      }
    }

    // Deterministic rule-based assistant fallback
    const urgentTasks = tasks.filter((t) => t.status !== 'done' && (t.priority === 'urgent' || t.priority === 'high'));
    return {
      answer: `Based on your schedule: You have ${tasks.filter((t) => t.status !== 'done').length} active tasks. Your highest priorities are: ${urgentTasks.map((t) => `"${t.title}"`).join(', ') || 'None'}. You also have ${events.length} scheduled classes/meetings.`,
      citations: urgentTasks.map((t) => t.title),
    };
  }

  private async queryCovexCode(query: string, context: any): Promise<string> {
    const endpoint = (process.env.COVEXCODE_ENDPOINT || 'https://llm.covexcode.com/v1').replace(/\/+$/, '');
    const model = process.env.COVEXCODE_MODEL || 'deepseek-v4-flash';
    const apiKey = process.env.COVEXCODE_API_KEY;

    const systemPrompt = `You are CampusPilot AI Copilot, an intelligent assistant grounded in the student's real academic deadlines and commitments.
Analyze their data strictly and provide direct, helpful, concise advice.
Never invent tasks, dates or classes that are not in the context.`;

    const userPrompt = `Student's actual schedule context:
${JSON.stringify(context, null, 2)}

Student query: "${query}"

Provide a concise, practical, helpful response:`;

    const requestBody = JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
      max_tokens: 300,
    });

    const parsedUrl = new URL(`${endpoint}/chat/completions`);
    const isHttps = parsedUrl.protocol === 'https:';
    const client = isHttps ? urllib : http;

    return new Promise((resolve, reject) => {
      const req = client.request(
        parsedUrl,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            'User-Agent': 'campuspilot-ai/1.0',
          },
          timeout: 20000,
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              try {
                const json = JSON.parse(data);
                resolve(json.choices[0]?.message?.content || 'No response generated.');
              } catch (e) {
                reject(e);
              }
            } else {
              reject(new Error(`API Error ${res.statusCode}: ${data}`));
            }
          });
        }
      );

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Copilot API request timed out'));
      });

      req.write(requestBody);
      req.end();
    });
  }
}
