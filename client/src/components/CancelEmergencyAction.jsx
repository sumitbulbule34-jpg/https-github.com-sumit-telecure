import { useState } from 'react';
import { XCircle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../i18n/LanguageContext';
import ConfirmationDialog from './ConfirmationDialog';

function getId(value) {
  return value && typeof value === 'object' ? value._id?.toString() : value?.toString();
}

export default function CancelEmergencyAction({ emergency, onCancelled }) {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const { t } = useLanguage();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const userId = getId(user?._id);
  const isOwner =
    (user?.role === 'patient' && getId(emergency.patientId) === userId) ||
    (user?.role === 'worker' &&
      emergency.createdByRole === 'worker' &&
      getId(emergency.createdById) === userId);
  const canCancel =
    (user?.role === 'admin' || isOwner) &&
    !emergency.assignedDoctorId &&
    ['pending', 'alerted', 'escalated'].includes(emergency.status);

  if (!canCancel) return null;

  const handleCancel = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/emergencies/${emergency._id}/cancel`);
      onCancelled?.(data.emergency);
      setDialogOpen(false);
      pushToast({
        title: t('cancelRequestSuccessTitle'),
        message: t('cancelRequestSuccessMessage'),
        type: 'success',
        recordNotification: false
      });
    } catch (err) {
      const message =
        err.response?.status === 409
          ? t('cancelRequestConflict')
          : err.response?.status === 403
          ? t('cancelRequestDenied')
          : t('cancelRequestErrorMessage');
      pushToast({
        title: t('cancelRequestErrorTitle'),
        message,
        type: 'error',
        recordNotification: false
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setDialogOpen(true)}
        className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 transition"
      >
        <XCircle className="w-3.5 h-3.5" />
        {t('cancelRequest')}
      </button>
      <ConfirmationDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onConfirm={handleCancel}
        title={t('cancelRequestTitle')}
        message={t('cancelRequestMessage')}
        confirmLabel={t('cancelRequestConfirm')}
        cancelLabel={t('cancel')}
        busyLabel={t('processing')}
        tone="critical"
        busy={busy}
      />
    </>
  );
}
