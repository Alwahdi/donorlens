'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@dl/ui/components/ui/form';
import { Alert, AlertDescription } from '@dl/ui/components/ui/alert';
import { useRegister } from '../../../hooks/useAuth';
import { authApi } from '../../../api/auth';
import { Eye, EyeOff, Loader2, Check, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import zxcvbnAsync from 'zxcvbn-typescript';
// @ts-ignore
import mailcheck from 'mailcheck';
import { TurnstileWidget } from '@/components/security/TurnstileWidget';

const registerSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Invalid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

interface PasswordRequirement {
  label: string;
  test: (password: string) => boolean;
}

const passwordRequirements: PasswordRequirement[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'One number', test: (p) => /[0-9]/.test(p) },
];

export function RegisterForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState<number>(0);
  const [passwordFeedback, setPasswordFeedback] = useState<string>('');
  const [emailSuggestion, setEmailSuggestion] = useState<string>('');
  const [emailValidation, setEmailValidation] = useState<{
    valid?: boolean;
    reason?: string;
    checking?: boolean;
  }>({});
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const register = useRegister();
  const router = useRouter();

  const form = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const password = form.watch('password');
  const confirmPassword = form.watch('confirmPassword');
  const email = form.watch('email');

  // Check password strength
  useEffect(() => {
    if (password) {
      const checkStrength = async () => {
        const result = await zxcvbnAsync(password);
        setPasswordStrength(result.score);
        setPasswordFeedback(result.feedback.warning || result.feedback.suggestions[0] || '');
      };
      checkStrength();
    } else {
      setPasswordStrength(0);
      setPasswordFeedback('');
    }
  }, [password]);

  // Check email for typos + validate deliverability
  useEffect(() => {
    if (!email || !email.includes('@')) {
      setEmailSuggestion('');
      setEmailValidation({});
      return;
    }

    mailcheck.run({
      email,
      suggested: (suggestion: any) => {
        setEmailSuggestion(suggestion.full);
      },
      empty: () => {
        setEmailSuggestion('');
      },
    });

    // Debounced MX validation — only after email looks complete
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(email)) return;

    setEmailValidation({ checking: true });
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await authApi.validateEmail(email);
        if (!controller.signal.aborted) {
          setEmailValidation(result.data);
        }
      } catch {
        if (!controller.signal.aborted) {
          setEmailValidation({});
        }
      }
    }, 800);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [email]);

  const handleCapsLock = (e: React.KeyboardEvent) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  const getPasswordStrengthColor = () => {
    switch (passwordStrength) {
      case 0:
      case 1:
        return 'bg-red-500';
      case 2:
        return 'bg-orange-500';
      case 3:
        return 'bg-yellow-500';
      case 4:
        return 'bg-green-500';
      default:
        return 'bg-gray-300';
    }
  };

  const getPasswordStrengthText = () => {
    switch (passwordStrength) {
      case 0:
        return 'Very Weak';
      case 1:
        return 'Weak';
      case 2:
        return 'Fair';
      case 3:
        return 'Good';
      case 4:
        return 'Strong';
      default:
        return '';
    }
  };

  const onSubmit = (data: RegisterFormData) => {
    register.mutate(
      {
        email: data.email,
        password: data.password,
        name: data.name,
        ...(turnstileToken ? { cfTurnstileResponse: turnstileToken } : {}),
      } as any,
      {
        onSuccess: () => {
          toast.success('Account created!', {
            description: 'Please check your email to verify your account.',
          });
          router.push('/verify-email');
        },
        onError: (error) => {
          toast.error('Failed to create account', {
            description: error.message || 'Please try again.',
          });
        },
      }
    );
  };

  const passwordsMatch = password && confirmPassword && password === confirmPassword;

  return (
    <div className="w-full space-y-6">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <AnimatePresence mode="wait">
            {register.isError && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <Alert variant="destructive">
                  <AlertDescription>
                    {register.error?.message || 'Failed to create account. Please try again.'}
                  </AlertDescription>
                </Alert>
              </motion.div>
            )}
          </AnimatePresence>

          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <motion.div whileFocus={{ scale: 1.01 }} transition={{ duration: 0.2 }}>
                    <Input
                      type="text"
                      placeholder="John Doe"
                      autoComplete="name"
                      autoFocus
                      className="transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                      {...field}
                    />
                  </motion.div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <div className="space-y-2">
                    <motion.div whileFocus={{ scale: 1.01 }} transition={{ duration: 0.2 }}>
                      <Input
                        type="email"
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                        {...field}
                      />
                    </motion.div>
                    <AnimatePresence>
                      {emailSuggestion && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="text-sm text-muted-foreground"
                        >
                          Did you mean{' '}
                          <button
                            type="button"
                            onClick={() => form.setValue('email', emailSuggestion)}
                            className="text-primary hover:underline font-medium"
                          >
                            {emailSuggestion}
                          </button>
                          ?
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <AnimatePresence>
                      {emailValidation.checking && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex items-center gap-1.5 text-xs text-muted-foreground"
                        >
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Verifying email...
                        </motion.div>
                      )}
                      {!emailValidation.checking && emailValidation.valid === false && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex items-center gap-1.5 text-xs text-red-500"
                        >
                          <X className="h-3 w-3" />
                          {emailValidation.reason === 'disposable_domain'
                            ? 'Disposable emails are not allowed'
                            : emailValidation.reason === 'no_mx_records'
                              ? 'This email domain cannot receive mail — check for typos'
                              : 'Invalid email address'}
                        </motion.div>
                      )}
                      {!emailValidation.checking && emailValidation.valid === true && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex items-center gap-1.5 text-xs text-green-500"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Email looks good
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <div className="space-y-3">
                    <div className="relative">
                      <motion.div whileFocus={{ scale: 1.01 }} transition={{ duration: 0.2 }}>
                        <Input
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Create a strong password"
                          autoComplete="new-password"
                          onKeyUp={handleCapsLock}
                          className="transition-all duration-200 focus:ring-2 focus:ring-primary/20 pr-10"
                          {...field}
                        />
                      </motion.div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>

                    <AnimatePresence>
                      {capsLockOn && (
                        <motion.div
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          className="flex items-center gap-2 text-sm text-amber-600"
                        >
                          <AlertTriangle className="h-4 w-4" />
                          <span>Caps Lock is on</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Password Strength Meter */}
                    {password && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Password strength:</span>
                          <span
                            className={`font-medium ${passwordStrength >= 3 ? 'text-green-600' : passwordStrength >= 2 ? 'text-yellow-600' : 'text-red-600'}`}
                          >
                            {getPasswordStrengthText()}
                          </span>
                        </div>
                        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                          <motion.div
                            className={`h-full ${getPasswordStrengthColor()} transition-all duration-300`}
                            initial={{ width: 0 }}
                            animate={{ width: `${(passwordStrength + 1) * 20}%` }}
                          />
                        </div>
                        {passwordFeedback && (
                          <p className="text-xs text-muted-foreground">{passwordFeedback}</p>
                        )}
                      </motion.div>
                    )}

                    {/* Password Requirements Checklist */}
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        Password must contain:
                      </p>
                      <div className="space-y-1">
                        {passwordRequirements.map((req, index) => {
                          const isMet = req.test(password || '');
                          return (
                            <motion.div
                              key={index}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: index * 0.05 }}
                              className="flex items-center gap-2 text-xs"
                            >
                              {isMet ? (
                                <Check className="h-3 w-3 text-green-600" />
                              ) : (
                                <X className="h-3 w-3 text-gray-400" />
                              )}
                              <span className={isMet ? 'text-green-600' : 'text-muted-foreground'}>
                                {req.label}
                              </span>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm Password</FormLabel>
                <FormControl>
                  <div className="space-y-2">
                    <div className="relative">
                      <motion.div whileFocus={{ scale: 1.01 }} transition={{ duration: 0.2 }}>
                        <Input
                          type={showConfirmPassword ? 'text' : 'password'}
                          placeholder="Confirm your password"
                          autoComplete="new-password"
                          onKeyUp={handleCapsLock}
                          className="transition-all duration-200 focus:ring-2 focus:ring-primary/20 pr-10"
                          {...field}
                        />
                      </motion.div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                      <AnimatePresence>
                        {passwordsMatch && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="absolute right-10 top-1/2 -translate-y-1/2"
                          >
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <TurnstileWidget onVerify={setTurnstileToken} action="register" />

          <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
            <Button type="submit" className="w-full" disabled={register.isPending}>
              {register.isPending && <AgentDots size="sm" />}
              Create account
            </Button>
          </motion.div>

          <div className="text-center text-sm">
            Already have an account?{' '}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </div>
        </form>
      </Form>
    </div>
  );
}
