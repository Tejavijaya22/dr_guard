import React, { useState, useEffect } from 'react';
import { User, CheckCircle2, AlertCircle, Loader2, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { updateMyProfile } from '../services/api';
import { useLangA11y } from '../context/LanguageAccessibilityContext';

export default function PatientProfilePage() {
  const { profile, user, refreshProfile } = useAuth();
  const { setLanguage } = useLangA11y();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setPhone(profile.phone || '');
      setAge(profile.age ?? '');
      setPreferredLanguage(profile.preferred_language || 'en');
    }
  }, [profile]);

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      await updateMyProfile({
        full_name: fullName,
        phone: phone || null,
        age: age === '' ? null : Number(age),
        preferred_language: preferredLanguage,
      });
      setLanguage(preferredLanguage);
      await refreshProfile();
      setMsg('Profile details updated successfully.');
    } catch (error) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account & Profile</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          View your account metadata and update permitted personal details. Role assignments are managed by administrators.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
          <div className="w-12 h-12 rounded-full bg-violet-100 border border-violet-200 text-violet-700 flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{profile?.full_name}</p>
            <p className="text-xs text-slate-500">{profile?.email || user?.email}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-semibold capitalize">
                Role: {profile?.role || 'patient'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                {profile?.email_verified || user?.email_confirmed_at ? 'Email Verified' : 'Pending Email Verification'}
              </span>
            </div>
          </div>
        </div>

        {msg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{msg}</span>
          </div>
        )}
        {err && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <span>{err}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-violet-500"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address (Read-only)
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={profile?.email || user?.email || ''}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-100 text-sm text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-violet-500"
              />
            </div>

            <div>
              <label htmlFor="prof-age" className="block text-xs font-semibold text-slate-700 mb-1">
                Age
              </label>
              <input
                id="prof-age"
                type="number"
                min="1"
                max="120"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-violet-500"
              />
            </div>

            <div>
              <label htmlFor="prof-lang" className="block text-xs font-semibold text-slate-700 mb-1">
                Preferred Language
              </label>
              <select
                id="prof-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-violet-500"
              >
                <option value="en">English</option>
                <option value="te">Telugu (తెలుగు)</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Registration Date</label>
              <div className="px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-100 text-sm text-slate-600">
                {profile?.created_at ? new Date(profile.created_at).toLocaleString() : 'N/A'}
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Profile Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
