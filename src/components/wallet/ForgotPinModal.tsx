import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RiLockPasswordLine, RiShieldCheckLine, RiErrorWarningLine } from 'react-icons/ri';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PinInput } from '@/components/shared/PinInput';
import authApi, { type SecurityQuestionsStatus } from '@/api/auth.api';
import { walletApi } from '@/api/wallet.api';
import { queryKeys } from '@/lib/queryKeys';
import { getApiErrorMessage, unwrapEnvelope } from '@/lib/fetchClient';
import { toast } from '@/hooks/useToast';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { TransactionPinStatus } from '@/types';

// ─── Forgot transaction PIN ───────────────────────────────────────────────────
// Answer both security questions (verify-for-pin-reset), then set a new PIN (transaction-pin/reset).
// 3 wrong answers block PIN changes until an admin resets them.

interface ForgotPinModalProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function ForgotPinModal({ open, onOpenChange }: ForgotPinModalProps) {
  const isMobile = useMediaQuery('(max-width: 639px)');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [step, setStep] = useState<'questions' | 'newPin'>('questions');
  const [answerOne, setAnswerOne] = useState('');
  const [answerTwo, setAnswerTwo] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const sqQuery = useQuery({
    queryKey: ['auth', 'security-questions'],
    queryFn: () => authApi.getSecurityQuestionsStatus(),
    enabled: open,
  });
  const pinQuery = useQuery({
    queryKey: queryKeys.wallet.pinStatus,
    queryFn: () => walletApi.getPinStatus(),
    enabled: open,
  });
  const sq = sqQuery.data ? unwrapEnvelope<SecurityQuestionsStatus>(sqQuery.data) : undefined;
  const pinStatus = pinQuery.data ? unwrapEnvelope<TransactionPinStatus>(pinQuery.data) : undefined;

  // A reset already authorised this session goes straight to the new PIN
  useEffect(() => {
    if (open && pinStatus?.isPinResetAuthorized) setStep('newPin');
  }, [open, pinStatus?.isPinResetAuthorized]);

  const verifyMutation = useMutation({
    mutationFn: () =>
      authApi.verifySecurityQuestionsForPinReset({
        answerOne: answerOne.trim(),
        answerTwo: answerTwo.trim(),
      }),
    onSuccess: () => setStep('newPin'),
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Those answers are not correct'));
      queryClient.invalidateQueries({ queryKey: queryKeys.wallet.pinStatus });
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => walletApi.resetPin({ pin: newPin }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.wallet.me });
      queryClient.invalidateQueries({ queryKey: queryKeys.wallet.pinStatus });
      toast.success('Transaction PIN reset. Use your new PIN to continue.');
      handleClose(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to reset PIN')),
  });

  const handleClose = (v: boolean) => {
    if (!v) {
      setStep('questions');
      setAnswerOne('');
      setAnswerTwo('');
      setNewPin('');
      setConfirmPin('');
    }
    onOpenChange(v);
  };

  const goToProfile = () => {
    handleClose(false);
    navigate(pathname.startsWith('/partner') ? '/partner/profile' : '/investor/profile');
  };

  const pinsMatch = newPin === confirmPin;
  const loading = sqQuery.isLoading || pinQuery.isLoading;
  const blocked = pinStatus?.isPinOperationsBlocked;
  const noQuestions = !loading && sq && !sq.isSet;

  const notice = (icon: React.ReactNode, title: string, body: string, action?: React.ReactNode) => (
    <div className="flex flex-col items-center text-center py-4">
      <div className="w-16 h-16 rounded-full bg-amber-500/15 flex items-center justify-center mb-4">
        {icon}
      </div>
      <p className="text-foreground font-semibold mb-1">{title}</p>
      <p className="text-foreground/50 text-sm mb-6">{body}</p>
      {action}
    </div>
  );

  let body: React.ReactNode;
  let footer: React.ReactNode = null;

  if (loading) {
    body = <p className="text-foreground/40 text-sm text-center py-10">Loading…</p>;
  } else if (blocked) {
    body = notice(
      <RiErrorWarningLine className="text-amber-500 h-8 w-8" />,
      'PIN changes are blocked',
      'Too many wrong answers. Please contact support to unblock your transaction PIN.',
    );
  } else if (step === 'questions' && noQuestions) {
    body = notice(
      <RiErrorWarningLine className="text-amber-500 h-8 w-8" />,
      'No security questions yet',
      'You need security questions to reset your PIN. Set them up under Security in your profile.',
      <Button variant="outline" className="rounded-xl" onClick={goToProfile}>
        Go to Profile
      </Button>,
    );
  } else if (step === 'questions') {
    body = (
      <div className="space-y-5">
        <p className="text-foreground/50 text-sm">
          Answer your security questions to reset your transaction PIN.
        </p>
        <div className="space-y-1.5">
          <Label>{sq?.questionOne ?? 'Security question 1'}</Label>
          <Input
            value={answerOne}
            onChange={(e) => setAnswerOne(e.target.value)}
            placeholder="Your answer"
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <Label>{sq?.questionTwo ?? 'Security question 2'}</Label>
          <Input
            value={answerTwo}
            onChange={(e) => setAnswerTwo(e.target.value)}
            placeholder="Your answer"
            autoComplete="off"
          />
        </div>
        <p className="text-xs text-foreground/40">
          After 3 wrong attempts, PIN changes are blocked until support unblocks them.
        </p>
      </div>
    );
    footer = (
      <Button
        className="w-full h-12 bg-accent hover:bg-accent/90 text-white font-semibold rounded-xl"
        onClick={() => verifyMutation.mutate()}
        disabled={!answerOne.trim() || !answerTwo.trim() || verifyMutation.isPending}
      >
        {verifyMutation.isPending ? 'Checking…' : 'Continue'}
      </Button>
    );
  } else {
    body = (
      <div className="space-y-6">
        <div className="space-y-3">
          <p className="text-xs font-medium text-foreground/50 uppercase tracking-wide text-center">
            New PIN
          </p>
          <PinInput value={newPin} onChange={setNewPin} />
        </div>
        <div className="space-y-3">
          <p className="text-xs font-medium text-foreground/50 uppercase tracking-wide text-center">
            Confirm PIN
          </p>
          <PinInput value={confirmPin} onChange={setConfirmPin} />
        </div>
        {confirmPin.length === 4 && !pinsMatch && (
          <p className="text-red-500 text-xs text-center">PINs do not match. Please re-enter.</p>
        )}
      </div>
    );
    footer = (
      <Button
        className="w-full h-12 bg-accent hover:bg-accent/90 text-white font-semibold rounded-xl"
        onClick={() => resetMutation.mutate()}
        disabled={newPin.length !== 4 || !pinsMatch || resetMutation.isPending}
      >
        {resetMutation.isPending ? 'Saving…' : 'Reset PIN'}
      </Button>
    );
  }

  const content = (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="px-5 pt-5 pb-4 border-b border-foreground/8 shrink-0">
        <SheetHeader>
          <SheetTitle className="text-base font-semibold text-foreground text-left">
            Forgot Transaction PIN
          </SheetTitle>
        </SheetHeader>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-6">
        {!blocked && !noQuestions && !loading && (
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 rounded-full bg-accent/15 flex items-center justify-center">
              <RiLockPasswordLine className="text-accent h-8 w-8" />
            </div>
          </div>
        )}
        {body}
      </div>

      <div className="px-5 py-4 border-t border-foreground/8 shrink-0 space-y-3">
        {footer}
        <div className="flex items-center justify-center gap-1.5 text-xs text-foreground/35">
          <RiShieldCheckLine />
          <span>Your PIN is encrypted and never stored in plain text</span>
        </div>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={handleClose}>
        <SheetContent side="bottom" className="rounded-t-2xl p-0 h-[88vh] flex flex-col overflow-hidden">
          {content}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="p-0 max-w-sm rounded-2xl overflow-hidden gap-0 flex flex-col max-h-[90vh]">
        <DialogHeader className="sr-only">
          <DialogTitle>Forgot Transaction PIN</DialogTitle>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}

// ─── "Forgot PIN?" link for the confirm-transaction screens ───────────────────

const LINK_TONES = {
  accent: 'text-accent',
  blue: 'text-blue-500',
  violet: 'text-violet-500',
} as const;

export function ForgotPinLink({
  tone = 'accent',
  className,
}: {
  tone?: keyof typeof LINK_TONES;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${LINK_TONES[tone]} text-xs font-semibold hover:underline min-h-11 px-2 ${className ?? ''}`}
      >
        Forgot PIN?
      </button>
      <ForgotPinModal open={open} onOpenChange={setOpen} />
    </>
  );
}
