import { getLocalBusinessDate, type ServerConfig } from '@utkarsh/config';
import type { StaffAvailability, TaskStatus } from '@utkarsh/contracts';
import type {
  AllocationService,
  StaffService,
  TasksAndStaffOpsService,
} from '@utkarsh/domain';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { buildPaginationMeta, sendSuccess } from '../middleware/index.js';

export type AdminStaffAllocationController = ReturnType<typeof AdminStaffAllocationController>;

export function AdminStaffAllocationController(
  config: ServerConfig,
  staffService: StaffService,
  allocationService: AllocationService,
  tasksOpsService: TasksAndStaffOpsService
) {
  return {
    listStaff: asyncHandler(async (req, res) => {
    const localDate = getLocalBusinessDate(new Date(), config.appTimezone);
    const q = req.query as unknown as {
      availability?: StaffAvailability;
      teamId?: string;
      isActive?: boolean;
    };
    const result = await staffService.listStaff(req.actor!, localDate, q);
    sendSuccess(req, res, { ...result, localBusinessDate: localDate }, HTTP_STATUS.OK);
  }),

    inviteStaff: asyncHandler(async (req, res) => {
    const invited = await staffService.inviteStaff({
      actor: req.actor!,
      ...req.body,
      requestId: req.requestId,
    });
    sendSuccess(req, res, invited, HTTP_STATUS.CREATED);
  }),

    getStaffById: asyncHandler(async (req, res) => {
    const localDate = getLocalBusinessDate(new Date(), config.appTimezone);
    const staff = await staffService.getStaffById(
      req.actor!,
      String(req.params.id),
      localDate
    );
    sendSuccess(req, res, { staff }, HTTP_STATUS.OK);
  }),

    updateStaff: asyncHandler(async (req, res) => {
    const localDate = getLocalBusinessDate(new Date(), config.appTimezone);
    const staff = await staffService.updateStaff({
      actor: req.actor!,
      staffId: String(req.params.id),
      localBusinessDate: localDate,
      patch: req.body,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { staff }, HTTP_STATUS.OK);
  }),

    updateStaffAvailability: asyncHandler(async (req, res) => {
    const localDate = getLocalBusinessDate(new Date(), config.appTimezone);
    const staff = await staffService.updateStaff({
      actor: req.actor!,
      staffId: String(req.params.id),
      localBusinessDate: localDate,
      patch: { availability: req.body.availability },
      requestId: req.requestId,
    });
    sendSuccess(req, res, { staff }, HTTP_STATUS.OK);
  }),

    deactivateStaff: asyncHandler(async (req, res) => {
    await staffService.deactivateStaff({
      actor: req.actor!,
      staffId: String(req.params.id),
      reason: req.body.reason,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { deactivated: true }, HTTP_STATUS.OK);
  }),

    listRoles: asyncHandler(async (req, res) => {
    const roles = await staffService.listRoles(req.actor!);
    sendSuccess(req, res, { roles }, HTTP_STATUS.OK);
  }),

    createRole: asyncHandler(async (req, res) => {
    const roles = await staffService.saveRole({
      actor: req.actor!,
      roleCode: req.body.code,
      name: req.body.name,
      description: req.body.description,
      permissions: req.body.permissions,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { roles }, HTTP_STATUS.CREATED);
  }),

    updateRole: asyncHandler(async (req, res) => {
    const roles = await staffService.saveRole({
      actor: req.actor!,
      roleCode: String(req.params.id),
      name: req.body.name,
      description: req.body.description,
      permissions: req.body.permissions,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { roles }, HTTP_STATUS.OK);
  }),

    getAllocationPolicy: asyncHandler(async (req, res) => {
    const policy = await allocationService.getPolicy(req.actor!);
    sendSuccess(req, res, { policy }, HTTP_STATUS.OK);
  }),

    updateAllocationPolicy: asyncHandler(async (req, res) => {
    const policy = await allocationService.updatePolicy({
      actor: req.actor!,
      patch: req.body,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { policy }, HTTP_STATUS.OK);
  }),

    getAllocationQueue: asyncHandler(async (req, res) => {
    const data = await allocationService.getQueue(req.actor!);
    sendSuccess(req, res, data, HTTP_STATUS.OK);
  }),

    previewAssignment: asyncHandler(async (req, res) => {
    const preview = await allocationService.previewAssignment({
      actor: req.actor!,
      leadId: req.body.leadId,
    });
    sendSuccess(req, res, preview, HTTP_STATUS.OK);
  }),

    runAllocationBatch: asyncHandler(async (req, res) => {
    const runResult = await allocationService.runAutoAllocationBatch({
      actor: req.actor!,
      limit: req.body.limit,
      correlationId: req.requestId,
    });
    sendSuccess(req, res, runResult, HTTP_STATUS.OK);
  }),

    assignLead: asyncHandler(async (req, res) => {
    const result = await allocationService.manualAssignOrReassign({
      actor: req.actor!,
      leadId: String(req.params.id),
      targetStaffId: req.body.staffId,
      reason: req.body.reason,
      overrideQuota: req.body.overrideQuota,
      requestId: req.requestId,
    });
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    listAdminTasks: asyncHandler(async (req, res) => {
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
  };
}
