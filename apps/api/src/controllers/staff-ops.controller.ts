import type { ServerConfig } from '@utkarsh/config';
import type { LeadStatus, TaskStatus } from '@utkarsh/contracts';
import type { LeadsService, TasksAndStaffOpsService } from '@utkarsh/domain';
import { API_CONSTANTS, HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { buildPaginationMeta, sendSuccess } from '../middleware/index.js';

export type StaffOpsController = ReturnType<typeof StaffOpsController>;

export function StaffOpsController(
  config: ServerConfig,
  leadsService: LeadsService,
  tasksOpsService: TasksAndStaffOpsService
) {
  return {
    getDashboard: asyncHandler(async (req, res) => {
    const dashboard = await tasksOpsService.getStaffDashboard(req.actor!);
    sendSuccess(req, res, dashboard, HTTP_STATUS.OK);
  }),

    listLeads: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      search?: string;
      status?: LeadStatus;
      limit: number;
      offset: number;
    };
    const result = await leadsService.listLeads(req.actor!, q);
    sendSuccess(
      req,
      res,
      { items: result.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(result.total, q.limit, q.offset, result.items.length)
    );
  }),

    getLeadDetail: asyncHandler(async (req, res) => {
    const lead = await leadsService.getLeadDetail(
      req.actor!,
      String(req.params.id)
    );
    sendSuccess(req, res, { lead }, HTTP_STATUS.OK);
  }),

    logContactAttempt: asyncHandler(async (req, res) => {
    const attempt = await tasksOpsService.logLeadContactAttempt({
      actor: req.actor!,
      leadId: String(req.params.id),
      disposition: req.body.disposition,
      notes: req.body.notes || undefined,
      nextFollowUpAt: req.body.nextFollowUpAt ?? null,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { attempt }, HTTP_STATUS.CREATED);
  }),

    addLeadNote: asyncHandler(async (req, res) => {
    const attempt = await tasksOpsService.logLeadContactAttempt({
      actor: req.actor!,
      leadId: String(req.params.id),
      disposition: 'REACHED',
      notes: req.body.notes,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { attempt }, HTTP_STATUS.CREATED);
  }),

    listTasks: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      status?: TaskStatus;
      overdueOnly?: boolean;
      limit: number;
      offset: number;
    };
    const result = await tasksOpsService.listTasks(req.actor!, q);
    sendSuccess(
      req,
      res,
      { items: result.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(result.total, q.limit, q.offset, result.items.length)
    );
  }),

    createTask: asyncHandler(async (req, res) => {
    const task = await tasksOpsService.createTask({
      actor: req.actor!,
      ...req.body,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { task }, HTTP_STATUS.CREATED);
  }),

    updateTask: asyncHandler(async (req, res) => {
    const task = await tasksOpsService.updateTask({
      actor: req.actor!,
      taskId: String(req.params.id),
      patch: req.body,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { task }, HTTP_STATUS.OK);
  }),

    listNotifications: asyncHandler(async (req, res) => {
    const q = req.query as unknown as { limit: number; offset: number };
    const data = await tasksOpsService.listNotifications(
      req.actor!,
      q.limit,
      q.offset
    );
    sendSuccess(
      req,
      res,
      { items: data.items, unreadCount: data.unreadCount },
      HTTP_STATUS.OK,
      buildPaginationMeta(data.total, q.limit, q.offset, data.items.length)
    );
  }),

    markNotificationRead: asyncHandler(async (req, res) => {
    const updated = await tasksOpsService.markNotificationRead(
      req.actor!,
      String(req.params.id)
    );
    sendSuccess(req, res, { updated }, HTTP_STATUS.OK);
  }),

    markAllNotificationsRead: asyncHandler(async (req, res) => {
    const count = await tasksOpsService.markAllNotificationsRead(req.actor!);
    sendSuccess(req, res, { markedCount: count }, HTTP_STATUS.OK);
  }),

    streamEvents: asyncHandler(async (req, res) => {
    if (!config.features.sseStream) {
      res.status(HTTP_STATUS.NOT_FOUND).end();
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const userId = req.actor!.userId;
    const sendHint = async () => {
      try {
        const latest = await tasksOpsService.listNotifications(
          req.actor!,
          5,
          0
        );
        // Send sanitized cache-invalidation hints only — never PII or private notes
        res.write(
          `event: hint\ndata: ${JSON.stringify({
            unreadCount: latest.unreadCount,
            latestNotificationId: latest.items[0]?.id ?? null,
            ts: Date.now(),
          })}\n\n`
        );
      } catch {
        // Ignore transient disconnect
      }
    };

    void sendHint();
    const timer = setInterval(
      () => void sendHint(),
      API_CONSTANTS.SSE_HINT_INTERVAL_MS
    );
    const keepAlive = setInterval(
      () => res.write(': ping\n\n'),
      API_CONSTANTS.SSE_KEEPALIVE_INTERVAL_MS
    );

    req.on('close', () => {
      clearInterval(timer);
      clearInterval(keepAlive);
      void userId;
    });
  }),
  };
}
