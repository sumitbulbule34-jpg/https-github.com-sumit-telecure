import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../i18n/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { translateClinicalDirection, translateClinicalDuration } from '../i18n/clinicalText';

export default function VerifyRxPage() {
  const { prescriptionId } = useParams();
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/prescriptions/verify/${prescriptionId}`)
      .then((res) => setData(res.data))
      .catch((err) =>
        setError(err.response?.data?.message || '')
      )
      .finally(() => setLoading(false));
  }, [prescriptionId]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-5">
      <div className="no-print flex justify-end">
        <LanguageSwitcher />
      </div>
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-slate-600">
          {t('rxVerifying')}
        </div>
      ) : data?.verified && data.prescription ? (
        <div className="bg-white rounded-2xl border-2 border-emerald-500 shadow-sm overflow-hidden">
          <div className="bg-emerald-600 text-white px-6 py-4 flex items-center gap-3">
            <CheckCircle2 className="w-7 h-7 shrink-0" />
            <div>
              <h1 className="text-lg font-extrabold">{t('rxVerifiedAuthentic')}</h1>
              <p className="text-xs text-emerald-100">
                {t('rxVerificationCode')}: {data.prescription.verificationCode}
              </p>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-bold text-slate-500 uppercase">{t('rxPrescribingDoctor')}</div>
                <div className="font-bold text-slate-900">
                  Dr. {data.prescription.doctor?.name || 'Clinician'}
                </div>
                <div className="text-xs text-slate-600">
                  {data.prescription.doctor?.specialization} • Reg:{' '}
                  {data.prescription.doctor?.registrationNo}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-bold text-slate-500 uppercase">{t('rxPatientDetails')}</div>
                <div className="font-bold text-slate-900">{data.prescription.patientName}</div>
                <div className="text-xs text-slate-600">
                  {t('rxIssued')}: {new Date(data.prescription.createdAt).toLocaleString()}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-500 uppercase mb-1">{t('rxDiagnosis')}</div>
              <div className="font-bold text-slate-900">{data.prescription.diagnosis}</div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-500 uppercase mb-2">
                {t('rxAuthorizedMedicines')}
              </div>
              <div className="space-y-2">
                {data.prescription.medicines.map((med, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap justify-between gap-2 text-sm"
                  >
                    <span className="font-bold text-slate-900">{med.name}</span>
                    <span className="text-slate-700">
                      {med.dosage} • {translateClinicalDirection(med.frequency, t)} • {translateClinicalDuration(med.duration, t)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {data.prescription.advice && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
                <span className="font-bold">{t('rxAdvice')}: </span>
                {data.prescription.advice}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border-2 border-red-500 shadow-sm p-6 flex items-start gap-3">
          <ShieldAlert className="w-7 h-7 text-red-600 shrink-0" />
          <div>
            <h1 className="text-lg font-extrabold text-red-800">{t('rxVerificationFailed')}</h1>
            <p className="text-sm text-slate-700 mt-1">{error || t('rxVerifyError')}</p>
          </div>
        </div>
      )}

      <div className="text-center">
        <Link to="/" className="text-sm font-bold text-[#0F4C5C] hover:underline">
          {t('rxReturnHome')}
        </Link>
      </div>
    </div>
  );
}
