'use client';

import { useState } from 'react';
import { formatApiErrorMessage } from '@/lib/api/errors';
import type { HistoryItem } from '../api';
import { useHistory, useHistoryRecord } from '../hooks';
import { formatFullDate, plural } from '../lib/model';

export function HistoryView({ departmentId }: { departmentId?: string }) {
  const [page, setPage] = useState(1);
  const history = useHistory(page, departmentId);
  const { items = [], totalPages = 1 } = history.data ?? {};
  return (
    <div className="view history">
      <div className="hw">
        <h2>Finished projects</h2>
        {history.isPending && <p className="note">Loading history…</p>}
        {history.isError && <p className="err">{formatApiErrorMessage(history.error)}</p>}
        {history.isSuccess && items.length === 0 && (
          <p className="note">
            No finished projects yet. When every ticket in a project is done, hand it over and it
            moves here.
          </p>
        )}
        {items.map((item) => (
          <Finished key={item.id} item={item} />
        ))}
        {totalPages > 1 && (
          <div className="btns">
            <button
              type="button"
              className="btn"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Newer
            </button>
            <button
              type="button"
              className="btn"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Older
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Finished({ item }: { item: HistoryItem }) {
  const [open, setOpen] = useState(false);
  const record = useHistoryRecord(item.id, open);
  const data = record.data;
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        {item.name}
        <span>
          {item.department.name}, {plural(item.ticketCount, 'ticket')}, handed over to{' '}
          {item.handedOverTo} on {formatFullDate(item.handedOverAt)}
        </span>
      </summary>
      {open && record.isPending && <p className="note">Loading tickets…</p>}
      {record.isError && <p className="err">{formatApiErrorMessage(record.error)}</p>}
      {data?.handoverNote && <p style={{ marginTop: 10 }}>{data.handoverNote}</p>}
      {data && (
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Title</th>
                <th>Phase</th>
                <th>People</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {data.tickets.map((t, i) => (
                <tr key={t.ref ?? i}>
                  <td className="key">{t.ref}</td>
                  <td>{t.title}</td>
                  <td>{typeof t.phase === 'number' ? data.phases[t.phase] : t.phase}</td>
                  <td>
                    {t.people?.map((p) => data.employees[p.code] ?? p.code).join(', ') ||
                      'Unassigned'}
                  </td>
                  <td>{t.dueDate ? formatFullDate(t.dueDate) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}
