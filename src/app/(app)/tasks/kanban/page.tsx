import { Suspense } from 'react';
import { TaskBoardApp } from '@/features/task-board/components/task-board-app';

export default function TaskKanbanPage() {
  return (
    <Suspense>
      <TaskBoardApp page="kanban" />
    </Suspense>
  );
}
