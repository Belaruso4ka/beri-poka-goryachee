import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { usePatchAdMutation } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import { STATUS_LABELS } from './adFormat.js';

/**
 * Быстрая смена состояния своего объявления (PATCH /ads/:id { status }) — без перехода в форму.
 * Выбор применяется сразу; пока запрос идёт, список заблокирован, ответ приходит уведомлением
 */
export default function StatusSelect({ ad, id = `status-${ad.id}` }) {
  const dispatch = useDispatch();
  const [patchAd, { isLoading }] = usePatchAdMutation();
  // Выбранное значение до прихода обновлённого объявления: без него список на миг вернулся бы к старому
  // состоянию — новое придёт только после перезапроса (инвалидация тегов). from — состояние, из которого меняли
  const [pending, setPending] = useState(null);
  const shown = pending && pending.from === ad.status ? pending.status : ad.status;

  async function handleChange(event) {
    const status = event.target.value;
    setPending({ status, from: ad.status });
    try {
      await patchAd({ id: ad.id, status }).unwrap();
      dispatch(notify(`«${ad.title}»: ${STATUS_LABELS[status].toLowerCase()}`));
    } catch (patchError) {
      setPending(null);
      dispatch(notify(`Не удалось изменить состояние: ${getErrorMessage(patchError)}`, 'error'));
    }
  }

  return (
    <div className="status-select">
      <label className="status-select__label" htmlFor={id}>Состояние</label>
      <select className="field__control status-select__control" id={id} value={shown}
        disabled={isLoading} aria-busy={isLoading} onChange={handleChange}>
        {Object.entries(STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </div>
  );
}
