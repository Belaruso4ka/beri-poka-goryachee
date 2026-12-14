import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router';
import { useDecideComplaintMutation, useGetComplaintsQuery } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Field from '../../components/Field.jsx';
import StatusBadge from '../ads/StatusBadge.jsx';
import BlockReasonDialog from '../moderation/BlockReasonDialog.jsx';
import { COMPLAINT_REASON_LABELS, COMPLAINT_STATUS_LABELS, toDecisionBody } from '../moderation/moderationForms.js';
import { formatMessageTime } from '../chats/chatFormat.js';
import AdminResults from './AdminResults.jsx';
import { COMPLAINT_FIELDS } from './adminForms.js';
import { useListParams } from './useListParams.js';

function ComplaintItem({ complaint, onDecide }) {
  const { ad, author, resolvedBy } = complaint;
  const isOpen = complaint.status === 'open';

  return (
    <li className="admin-item">
      <div className="admin-item__head">
        <h3 className="admin-item__title"><Link to={`/ads/${ad.id}`}>{ad.title}</Link></h3>
        <span className="ad__badges">
          <StatusBadge status={ad.status} />
          {ad.moderationStatus === 'blocked' && <StatusBadge status="blocked" />}
        </span>
      </div>
      <dl className="details admin-item__details">
        <div className="details__row"><dt>Причина</dt><dd>{COMPLAINT_REASON_LABELS[complaint.reason]}</dd></div>
        <div className="details__row"><dt>Комментарий</dt><dd>{complaint.comment || '—'}</dd></div>
        <div className="details__row"><dt>Пожаловался</dt><dd>{author.name}</dd></div>
        <div className="details__row"><dt>Продавец</dt><dd>{ad.owner.name}</dd></div>
        <div className="details__row">
          <dt>Подана</dt><dd><time dateTime={complaint.createdAt}>{formatMessageTime(complaint.createdAt)}</time></dd>
        </div>
        {!isOpen && (
          <>
            <div className="details__row"><dt>Решение</dt><dd>{COMPLAINT_STATUS_LABELS[complaint.status]}</dd></div>
            <div className="details__row"><dt>Комментарий решения</dt><dd>{complaint.decisionComment || '—'}</dd></div>
            <div className="details__row">
              <dt>Рассмотрел</dt>
              <dd>{resolvedBy?.name ?? '—'}{complaint.resolvedAt && `, ${formatMessageTime(complaint.resolvedAt)}`}</dd>
            </div>
          </>
        )}
      </dl>
      {isOpen && (
        <div className="actions admin-item__actions">
          <button className="button button--danger" type="button" onClick={() => onDecide('block', complaint)}>
            Заблокировать объявление
          </button>
          <button className="button button--ghost" type="button" onClick={() => onDecide('reject', complaint)}>
            Отклонить жалобу
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * Вкладка «Жалобы» (/admin/complaints, открывается по умолчанию): очередь открытых жалоб — старые сверху —
 * и история решений. «Заблокировать» требует причину (она станет причиной блокировки и закроет остальные жалобы
 * на объявление), «Отклонить» — подтверждения
 */
export default function ComplaintsTab() {
  const dispatch = useDispatch();
  const { filters, page, apiParams, changeFilters, goToPage } = useListParams(COMPLAINT_FIELDS);
  const query = useGetComplaintsQuery(apiParams);
  const [decideComplaint] = useDecideComplaintMutation();
  // Окно решения: { decision: 'block' | 'reject', complaint } или null
  const [pending, setPending] = useState(null);
  const isQueue = filters.status === '';

  // Ошибку (например, 409 — жалобу уже рассмотрел другой администратор) покажет окно причины
  async function block(reason) {
    const { complaint } = pending;
    await decideComplaint({ id: complaint.id, body: toDecisionBody('block', reason) }).unwrap();
    setPending(null);
    dispatch(notify(`«${complaint.ad.title}» заблокировано, жалоба удовлетворена`));
  }

  async function reject() {
    const { complaint } = pending;
    setPending(null);
    try {
      await decideComplaint({ id: complaint.id, body: toDecisionBody('reject') }).unwrap();
      dispatch(notify('Жалоба отклонена'));
    } catch (error) {
      dispatch(notify(`Не удалось отклонить: ${getErrorMessage(error)}`, 'error'));
    }
  }

  return (
    <section aria-labelledby="complaints-title">
      <h2 className="section-title" id="complaints-title">{isQueue ? 'Очередь жалоб' : 'Рассмотренные жалобы'}</h2>
      <div className="filters filters--admin">
        <Field id="complaint-status" label="Показать">
          <select className="field__control" id="complaint-status" value={filters.status}
            onChange={(event) => changeFilters({ status: event.target.value })}>
            <option value="">На рассмотрении — сначала старые</option>
            <option value="resolved">Удовлетворённые</option>
            <option value="rejected">Отклонённые</option>
          </select>
        </Field>
      </div>

      <AdminResults query={query} page={page} onPageChange={goToPage} label="Список жалоб"
        emptyTitle={isQueue ? 'Очередь пуста' : 'Жалоб нет'}
        emptyText={isQueue ? 'Новых жалоб нет — все рассмотрены.' : undefined}
        renderItem={(complaint) => (
          <ComplaintItem key={complaint.id} complaint={complaint}
            onDecide={(decision, target) => setPending({ decision, complaint: target })} />
        )} />

      <BlockReasonDialog open={pending?.decision === 'block'} title="Заблокировать объявление?"
        text={`«${pending?.complaint.ad.title}» исчезнет из каталога, жалоба будет удовлетворена, остальные жалобы на него закроются.`}
        confirmText="Заблокировать" onSubmit={block} onClose={() => setPending(null)} />
      <ConfirmDialog open={pending?.decision === 'reject'} title="Отклонить жалобу?"
        text={`Объявление «${pending?.complaint.ad.title}» останется в каталоге.`}
        confirmText="Отклонить" onConfirm={reject} onCancel={() => setPending(null)} />
    </section>
  );
}
