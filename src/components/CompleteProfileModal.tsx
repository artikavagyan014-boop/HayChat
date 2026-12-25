import React, { useState } from 'react';
import { Loader2, LogOut, UserCheck } from 'lucide-react';
import { LIMITS } from '../lib/constants';

interface CompleteProfileModalProps {
  suggestedName: string;
  onSubmit: (firstName: string, lastName: string) => Promise<void>;
  onSignOut: () => void;
}

export const CompleteProfileModal: React.FC<CompleteProfileModalProps> = ({
  suggestedName,
  onSubmit,
  onSignOut,
}) => {
  const initialParts = suggestedName.trim().split(/\s+/).filter(Boolean);
  const [firstName, setFirstName] = useState(initialParts[0] || '');
  const [lastName, setLastName] = useState(initialParts.slice(1).join(' ') || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = firstName.trim().length >= 2 && lastName.trim().length >= 2;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || submitting) {
      setError('Խնդրում ենք մուտքագրել և՛ անունը, և՛ ազգանունը (յուրաքանչյուրը առնվազն 2 տառ)։');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(firstName, lastName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել տվյալները։');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-[#111827]">Ավարտիր գրանցումը</h1>
          <p className="text-sm text-[#5B6472] leading-relaxed">
            HayChat-ում գրանցվելու համար անունը և ազգանունը պարտադիր են։ Միայն մեկ անունով հաշիվները չեն թույլատրվում։
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-first" className="block text-sm font-medium text-[#111827] mb-1.5">
              Անուն
            </label>
            <input
              id="reg-first"
              type="text"
              required
              autoFocus
              value={firstName}
              onChange={(e) => setFirstName(e.target.value.slice(0, Math.floor(LIMITS.DISPLAY_NAME_MAX / 2)))}
              placeholder="Օր․՝ Արամ"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="reg-last" className="block text-sm font-medium text-[#111827] mb-1.5">
              Ազգանուն
            </label>
            <input
              id="reg-last"
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value.slice(0, Math.floor(LIMITS.DISPLAY_NAME_MAX / 2)))}
              placeholder="Օր․՝ Պետրոսյան"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!valid || submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Շարունակել դեպի HayChat</span>
          </button>
        </form>

        <div className="pt-3 border-t border-[#F0F2F5] flex justify-center">
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6472] hover:text-[#111827] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Դուրս գալ հաշվից</span>
          </button>
        </div>
      </div>
    </div>
  );
};
