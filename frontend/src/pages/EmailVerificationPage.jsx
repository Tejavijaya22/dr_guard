import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, MailCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function EmailVerificationPage() {
  const { user, isAuthenticated } = useAuth();
  const verified = Boolean(user?.email_confirmed_at);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#060b22] via-[#0c163a] to-[#08102b] px-4 py-8">
      <div className="flex items-center gap-2.5 mb-6">
        <div className="w-9 h-9 rounded-xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center text-violet-400">
          <Eye className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">DR-Guard</h1>
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-7 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center mx-auto">
          <MailCheck className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">
          {verified ? 'Email Verified!' : 'Verify Your Email Address'}
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          {verified
            ? 'Your email address has been confirmed. You can now access your DR-Guard dashboard.'
            : 'Please open the verification link sent to your registered email address. Once verified, sign in to access your Patient Dashboard.'}
        </p>

        <Link
          to={isAuthenticated ? '/patient' : '/login'}
          className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold text-sm transition-colors"
        >
          <span>{isAuthenticated ? 'Continue to Dashboard' : 'Proceed to Sign In'}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
