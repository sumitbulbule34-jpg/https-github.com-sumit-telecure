import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, ExternalLink, Printer, ShieldCheck } from 'lucide-react';
import api from '../services/api';

export default function PrescriptionPrintPage() {
  const { id } = useParams();
  const [rx, setRx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/prescriptions/${id}`)
      .then((res) => setRx(res.data.prescription))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load prescription'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="max-w-3xl mx-auto p-6 text-slate-600">Loading prescription...</div>;
  }

  if (error || !rx) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <div className="p-5 rounded-2xl bg-red-50 border border-red-200 text-red-800 font-semibold">
          {error || 'Prescription not found'}
        </div>
      </div>
    );
  }

  const verifyUrl = `${window.location.origin}/verify-rx/${rx._id}`;
  const patientName =
    rx.patientDisplayName ||
    rx.patientId?.name ||
    rx.emergencyId?.assistedPatientInfo?.name ||
    'TeleCure Patient';

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to={rx.emergencyId?._id ? `/consultation/${rx.emergencyId._id}` : '/'}
          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to={`/verify-rx/${rx._id}`}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-4 h-4" />
            Open Verify Route
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0F4C5C] hover:bg-[#0A3642] text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print Prescription
          </button>
        </div>
      </div>

      {/* Printable Prescription Card */}
      <div className="print-card bg-white rounded-2xl border border-slate-300 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F4C5C] pb-4">
          <div>
            <div className="text-2xl font-extrabold text-[#0F4C5C]">TeleCure Digital Rx</div>
            <div className="text-xs text-slate-600">
              Telemedicine &amp; Emergency Link for Community Urgent Response
            </div>
            <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-4 h-4" />
              QR-Verified Prescription • {rx.verificationCode}
            </div>
          </div>

          <div className="flex flex-col items-center p-2 bg-white border border-slate-200 rounded-xl">
            <QRCodeSVG value={verifyUrl} size={96} level="M" />
            <span className="text-[10px] font-mono text-slate-500 mt-1">Scan to Verify</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-1">
            <div className="text-xs font-bold uppercase text-slate-500">Prescribing Doctor</div>
            <div className="font-bold text-slate-900">Dr. {rx.doctorId?.name || 'Clinician'}</div>
            <div className="text-xs text-slate-600">
              {rx.doctorId?.specialization || 'Physician'} • Reg:{' '}
              {rx.doctorId?.registrationNo || 'KMC'}
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-1">
            <div className="text-xs font-bold uppercase text-slate-500">Patient Details</div>
            <div className="font-bold text-slate-900">{patientName}</div>
            <div className="text-xs text-slate-600">
              Issued: {new Date(rx.createdAt).toLocaleString()}
            </div>
            <div className="text-xs text-slate-600">
              Location: {rx.emergencyId?.location?.address || 'Rural Karnataka'}
            </div>
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase text-slate-500 mb-1">Diagnosis</div>
          <div className="text-base font-bold text-slate-900 bg-slate-50 p-3 rounded-xl border border-slate-200">
            {rx.diagnosis}
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase text-slate-500 mb-2">Prescribed Medicines</div>
          <table className="w-full text-sm border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="p-2.5 border border-slate-300 font-bold">Medicine</th>
                <th className="p-2.5 border border-slate-300 font-bold">Dosage</th>
                <th className="p-2.5 border border-slate-300 font-bold">Frequency</th>
                <th className="p-2.5 border border-slate-300 font-bold">Duration</th>
              </tr>
            </thead>
            <tbody>
              {rx.medicines.map((m, idx) => (
                <tr key={idx}>
                  <td className="p-2.5 border border-slate-300 font-semibold">{m.name}</td>
                  <td className="p-2.5 border border-slate-300">{m.dosage}</td>
                  <td className="p-2.5 border border-slate-300">{m.frequency}</td>
                  <td className="p-2.5 border border-slate-300">{m.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rx.advice && (
          <div>
            <div className="text-xs font-bold uppercase text-slate-500 mb-1">Clinical Advice</div>
            <div className="text-sm text-slate-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
              {rx.advice}
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>Pharmacy Verification URL: {verifyUrl}</span>
          <span>TeleCure Rural Health Network</span>
        </div>
      </div>
    </div>
  );
}
