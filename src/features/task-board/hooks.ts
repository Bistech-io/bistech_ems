'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchDepartments } from '@/features/employees/api';
import {
  fetchGraph,
  fetchHistory,
  fetchHistoryRecord,
  fetchKanban,
  fetchPeople,
  fetchProjects,
  fetchTicket,
} from './api';
import { filterIds, type BoardFilter } from './lib/model';

const REFRESH_MS = 20_000;

export const boardKeys = {
  all: ['task-board'] as const,
  graph: ['task-board', 'graph'] as const,
  kanban: (filter: BoardFilter, mine: boolean) => ['task-board', 'kanban', filter, mine] as const,
  ticket: (id: string) => ['task-board', 'ticket', id] as const,
  projects: ['task-board', 'projects'] as const,
  history: (page: number, departmentId?: string) =>
    ['task-board', 'history', page, departmentId ?? 'all'] as const,
  historyRecord: (id: string) => ['task-board', 'history-record', id] as const,
  people: ['task-people'] as const,
};

export const useGraph = () =>
  useQuery({
    queryKey: boardKeys.graph,
    queryFn: fetchGraph,
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });

export const useKanban = (filter: BoardFilter, mine: boolean, enabled: boolean) =>
  useQuery({
    queryKey: boardKeys.kanban(filter, mine),
    queryFn: () => fetchKanban({ ...filterIds(filter), mine }),
    enabled,
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useTicketDetail = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: boardKeys.ticket(id),
    queryFn: () => fetchTicket(id),
    enabled,
    retry: false,
  });

export const useProjects = (enabled: boolean) =>
  useQuery({ queryKey: boardKeys.projects, queryFn: fetchProjects, enabled, retry: false });

export const usePeople = (enabled: boolean) =>
  useQuery({
    queryKey: boardKeys.people,
    queryFn: fetchPeople,
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
  });

export const useDepartments = () =>
  useQuery({
    queryKey: ['task-departments'],
    queryFn: fetchDepartments,
    staleTime: 5 * 60_000,
    retry: false,
  });

export const useHistory = (page: number, departmentId?: string) =>
  useQuery({
    queryKey: boardKeys.history(page, departmentId),
    queryFn: () => fetchHistory(page, departmentId),
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useHistoryRecord = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: boardKeys.historyRecord(id),
    queryFn: () => fetchHistoryRecord(id),
    enabled,
    staleTime: Infinity,
    retry: false,
  });
