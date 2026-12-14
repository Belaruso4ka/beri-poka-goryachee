import { useDispatch } from 'react-redux';
import { useModerateAdMutation } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import BlockReasonDialog from './BlockReasonDialog.jsx';
import { toAdModerationBody } from './moderationForms.js';

/**
 * Окна прямой модерации объявления (PATCH /moderation/ads/:id): блокировка с причиной и разблокировка
 * с подтверждением. Одна пара окон на страницу: target — { action: 'block' | 'unblock', ad: { id, title } }
 * или null (окна закрыты). Используется на карточке объявления и во вкладке «Объявления» админ-раздела
 */
export default function AdModerationDialogs({ target, onClose }) {
  const dispatch = useDispatch();
  const [moderateAd] = useModerateAdMutation();
  const ad = target?.ad;

  async function block(reason) {
    await moderateAd({ id: ad.id, body: toAdModerationBody(true, reason) }).unwrap();
    onClose();
    dispatch(notify(`«${ad.title}» заблокировано и скрыто из каталога`));
  }

  async function unblock() {
    onClose();
    try {
      await moderateAd({ id: ad.id, body: toAdModerationBody(false) }).unwrap();
      dispatch(notify(`«${ad.title}» снова в каталоге`));
    } catch (error) {
      dispatch(notify(`Не удалось разблокировать: ${getErrorMessage(error)}`, 'error'));
    }
  }

  return (
    <>
      <BlockReasonDialog open={target?.action === 'block'} title="Заблокировать объявление?"
        text={`«${ad?.title}» исчезнет из каталога и поиска. Открытые жалобы на него будут закрыты.`}
        onSubmit={block} onClose={onClose} />
      <ConfirmDialog open={target?.action === 'unblock'} title="Разблокировать объявление?"
        text={`«${ad?.title}» снова появится в каталоге, причина блокировки будет удалена.`}
        confirmText="Разблокировать" onConfirm={unblock} onCancel={onClose} />
    </>
  );
}
