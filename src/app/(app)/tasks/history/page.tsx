import { Suspense } from 'react';
import { TaskBoardApp } from '@/features/task-board/components/task-board-app';

export default function TaskHistoryPage() {
  return (
    <Suspense>
      <TaskBoardApp page="history" />
    </Suspense>
  );
}
