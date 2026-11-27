#!/usr/bin/env python3
"""
CovexCode CLI & Assistant Bridge
Uses your CovexCode tokens (DeepSeek models) via https://llm.covexcode.com/v1
"""

import sys
import os
import json
import urllib.request
import urllib.error

ENDPOINT = os.environ.get("COVEXCODE_ENDPOINT", "https://llm.covexcode.com/v1").rstrip("/")
API_KEY = os.environ.get("COVEXCODE_API_KEY", "")
DEFAULT_MODEL = os.environ.get("COVEXCODE_MODEL", "deepseek-v4-flash")


def call_covex(messages, model=None, show_reasoning=True):
    if not API_KEY:
        print("Error: COVEXCODE_API_KEY is not set.", file=sys.stderr)
        sys.exit(1)

    url = f"{ENDPOINT}/chat/completions"
    payload = {
        "model": model or DEFAULT_MODEL,
        "messages": messages,
    }

    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {API_KEY}",
            "Content-Type": "application/json",
            "User-Agent": "covexcode-bridge/1.0",
        },
        data=json.dumps(payload).encode("utf-8"),
    )

    try:
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            choice = data["choices"][0]["message"]
            content = choice.get("content", "")
            reasoning = choice.get("reasoning_content")
            usage = data.get("usage", {})
            return {
                "content": content,
                "reasoning": reasoning,
                "usage": usage,
                "model": data.get("model", model or DEFAULT_MODEL),
            }
    except urllib.error.HTTPError as e:
        error_body = e.read().decode("utf-8", errors="replace")
        print(f"HTTP Error {e.code}: {error_body}", file=sys.stderr)
        raise
    except Exception as e:
        print(f"Error calling CovexCode endpoint: {e}", file=sys.stderr)
        raise


def interactive_chat():
    print("=" * 60)
    print(f"  CovexCode Chat ({DEFAULT_MODEL})")
    print(f"  Endpoint: {ENDPOINT}")
    print("  Type 'exit' or 'quit' to end. Type '/clear' to reset.")
    print("=" * 60)

    messages = [
        {
            "role": "system",
            "content": "You are a helpful coding assistant powered by CovexCode.",
        }
    ]

    while True:
        try:
            user_input = input("\nYou > ").strip()
        except (KeyboardInterrupt, EOFError):
            print("\nExiting.")
            break

        if not user_input:
            continue
        if user_input.lower() in ("exit", "quit"):
            break
        if user_input.lower() == "/clear":
            messages = [messages[0]]
            print("[Context cleared]")
            continue

        messages.append({"role": "user", "content": user_input})
        print("\nThinking...", end="\r", flush=True)

        try:
            res = call_covex(messages)
            if res.get("reasoning"):
                print(f"\n[Reasoning]: {res['reasoning']}\n")
            print(f"DeepSeek > {res['content']}")
            usage = res.get("usage", {})
            print(
                f"\n(Tokens: prompt={usage.get('prompt_tokens', 0)}, completion={usage.get('completion_tokens', 0)}, total={usage.get('total_tokens', 0)})"
            )
            messages.append({"role": "assistant", "content": res["content"]})
        except Exception:
            pass


def main():
    if len(sys.argv) > 1:
        # One-shot command line query
        prompt = " ".join(sys.argv[1:])
        messages = [
            {"role": "system", "content": "You are a helpful coding assistant."},
            {"role": "user", "content": prompt},
        ]
        res = call_covex(messages)
        if res.get("reasoning"):
            print(f"[Reasoning]:\n{res['reasoning']}\n")
        print(res["content"])
    else:
        interactive_chat()


if __name__ == "__main__":
    main()
