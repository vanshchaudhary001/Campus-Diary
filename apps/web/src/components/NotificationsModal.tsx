import React from 'react';
import { Bell, AlertTriangle, Clock, ArrowRight } from 'lucide-react';
import { Dialog } from './Dialog';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    severity: 'urgent' | 'warning' | 'info' | string;
    actionTab?: string;
  }>;
  onNavigateTab: (tab: string) => void;
}

const SEVERITY_LABEL: Record<string, string> = {
  urgent: 'Urgent',
  warning: 'Caution',
  info: 'Note',
};

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onNavigateTab,
}) => {
  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title="Alerts"
      description="Derived from your saved data — overdue work, conflicts and drafts awaiting review."
      variant="right"
    >
      <div className="p-4 space-y-3">
        {notifications.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Bell size={20} className="mx-auto text-ink-400" aria-hidden="true" />
            <p className="text-sm text-ink-700">Nothing needs your attention.</p>
            <p className="text-xs text-ink-500">
              No overdue tasks, no conflicts, no drafts waiting for review.
            </p>
          </div>
        ) : (
          notifications.map((notification) => {
            const isUrgent = notification.severity === 'urgent';
            const isWarning = notification.severity === 'warning';

            return (
              <article
                key={notification.id}
                className={`p-4 rounded-lg border space-y-2 ${
                  isUrgent
                    ? 'bg-ruby-100/50 border-ruby-200'
                    : isWarning
                      ? 'bg-gold-100/60 border-gold-200'
                      : 'bg-offwhite border-ink-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-bold text-xs text-ink-900">
                    {isUrgent ? (
                      <AlertTriangle size={14} className="text-ruby-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock size={14} className="text-teal-600 shrink-0" aria-hidden="true" />
                    )}
                    <span>{notification.title}</span>
                  </h3>
                  <span
                    className={`shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                      isUrgent
                        ? 'bg-ruby-100 text-ruby-700'
                        : isWarning
                          ? 'bg-gold-100 text-gold-700'
                          : 'bg-teal-100 text-teal-700'
                    }`}
                  >
                    {SEVERITY_LABEL[notification.severity] ?? notification.severity}
                  </span>
                </div>

                <p className="text-xs text-ink-700 leading-relaxed">{notification.message}</p>

                {notification.actionTab && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab(notification.actionTab!);
                        onClose();
                      }}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-600 flex items-center gap-1"
                    >
                      Open <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </Dialog>
  );
};
