'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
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
import { Checkbox } from '@dl/ui/components/ui/checkbox';
import { useLogin } from '../../../hooks/useAuth';
import { useSearchParams, useRouter } from 'next/navigation';
import { Eye, EyeOff, AlertTriangle, Play } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { TurnstileWidget } from '@/components/security/TurnstileWidget';

const DEMO_EMAIL = 'demo@hopefoundation.org';
const DEMO_PASSWORD = 'DemoPass123!';

// ─── Sign-in loading overlay ──────────────────────────────────────────────────

function SignInOverlay() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;

  const overlay = (
    <motion.div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      style={{
        background:
          'radial-gradient(ellipse at 50% 40%, hsl(var(--primary) / 0.18) 0%, #0a0a0f 70%)',
        backdropFilter: 'blur(6px)',
      }}
    >
      {/* Background shimmer layer */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.06, 0] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, hsl(var(--primary)) 0%, transparent 70%)',
        }}
      />

      {/* Logo + rings */}
      <div className="relative flex items-center justify-center">
        {/* Pulsing rings */}
        {[1, 2, 3].map((i) => (
          <motion.div
            key={i}
            className="absolute rounded-full border border-primary/20"
            initial={{ width: 56, height: 56, opacity: 0.6 }}
            animate={{ width: 56 + i * 36, height: 56 + i * 36, opacity: 0 }}
            transition={{
              duration: 2,
              delay: i * 0.4,
              repeat: Infinity,
              ease: 'easeOut',
            }}
          />
        ))}

        {/* Logo mark */}
        <motion.div
          className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary shadow-xl shadow-primary/30"
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.34, 1.56, 0.64, 1] }}
        >
          <span className="text-xl font-bold text-primary-foreground">DL</span>
        </motion.div>
      </div>

      {/* Text block */}
      <motion.div
        className="mt-8 flex flex-col items-center gap-2 text-center"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <p className="text-[15px] font-semibold text-white">Loading your workspace</p>
        <p className="text-[13px] text-white/50">Just a moment…</p>
      </motion.div>

      {/* Animated dots */}
      <motion.div
        className="mt-5 flex items-center gap-1.5"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.35 }}
      >
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="block h-1.5 w-1.5 rounded-full bg-primary/60"
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
            transition={{
              duration: 1.2,
              delay: i * 0.2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </motion.div>
    </motion.div>
  );

  return createPortal(overlay, document.body);
}

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

type LoginFormData = z.infer<typeof loginSchema>;

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);
  const [isNavigating, setIsNavigating] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const login = useLogin();
  const searchParams = useSearchParams();
  const router = useRouter();

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  // Handle caps lock detection
  const handleCapsLock = (e: React.KeyboardEvent) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  // Rate limiting countdown
  useEffect(() => {
    if (rateLimitSeconds > 0) {
      const timer = setTimeout(() => {
        setRateLimitSeconds(rateLimitSeconds - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [rateLimitSeconds]);

  // Load remembered email from sessionStorage (safer than localStorage against XSS)
  useEffect(() => {
    const rememberedEmail = sessionStorage.getItem('rememberedEmail');
    if (rememberedEmail) {
      form.setValue('email', rememberedEmail);
      form.setValue('rememberMe', true);
    }
    // Migrate from old localStorage if present
    const old = localStorage.getItem('rememberedEmail');
    if (old) {
      localStorage.removeItem('rememberedEmail');
      sessionStorage.setItem('rememberedEmail', old);
      if (!rememberedEmail) {
        form.setValue('email', old);
        form.setValue('rememberMe', true);
      }
    }
  }, [form]);

  const onSubmit = (data: LoginFormData) => {
    if (rateLimitSeconds > 0) {
      toast.error('Too many attempts', {
        description: `Please wait ${rateLimitSeconds} seconds before trying again.`,
      });
      return;
    }

    login.mutate(
      { ...data, ...(turnstileToken ? { cfTurnstileResponse: turnstileToken } : {}) } as any,
      {
        onSuccess: (response) => {
          if (data.rememberMe) {
            sessionStorage.setItem('rememberedEmail', data.email);
          } else {
            sessionStorage.removeItem('rememberedEmail');
          }
          setIsNavigating(true);
          const explicit = searchParams.get('redirect');
          const defaultRedirect = response?.data?.user?.isPlatformAdmin ? '/admin' : '/dashboard';
          // Prevent open redirect — only allow same-origin paths
          const safeRedirect =
            explicit && explicit.startsWith('/') && !explicit.startsWith('//')
              ? explicit
              : defaultRedirect;
          window.location.href = safeRedirect;
        },
        onError: (error: any) => {
          // Simulate rate limiting (in production, this would come from the API)
          if (error.message?.includes('too many') || error.message?.includes('rate limit')) {
            setRateLimitSeconds(30);
          }

          toast.error('Failed to sign in', {
            description: error.message || 'Please check your credentials and try again.',
          });
        },
      }
    );
  };

  const isRateLimited = rateLimitSeconds > 0;

  return (
    <>
      <AnimatePresence>{isNavigating && <SignInOverlay />}</AnimatePresence>
      <div className="w-full space-y-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <AnimatePresence mode="wait">
              {login.isError && !isRateLimited && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <Alert variant="destructive" role="alert">
                    <AlertDescription>
                      {login.error?.message || 'Failed to sign in. Please check your credentials.'}
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}

              {isRateLimited && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <Alert variant="destructive" role="alert">
                    <AlertDescription className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Too many login attempts. Please wait {rateLimitSeconds} seconds.
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}
            </AnimatePresence>

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <motion.div whileFocus={{ scale: 1.01 }} transition={{ duration: 0.2 }}>
                      <Input
                        type="email"
                        placeholder="you@example.com"
                        autoComplete="email"
                        autoFocus
                        className="transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                        aria-describedby={form.formState.errors.email ? 'email-error' : undefined}
                        {...field}
                      />
                    </motion.div>
                  </FormControl>
                  <FormMessage id="email-error" role="alert" />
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
                    <div className="space-y-2">
                      <div className="relative">
                        <motion.div whileFocus={{ scale: 1.01 }} transition={{ duration: 0.2 }}>
                          <Input
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Enter your password"
                            autoComplete="current-password"
                            onKeyUp={handleCapsLock}
                            className="transition-all duration-200 focus:ring-2 focus:ring-primary/20 pr-10"
                            aria-describedby={
                              form.formState.errors.password ? 'password-error' : undefined
                            }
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
                          tabIndex={-1}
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
                            role="alert"
                          >
                            <AlertTriangle className="h-4 w-4" />
                            <span>Caps Lock is on</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </FormControl>
                  <FormMessage id="password-error" role="alert" />
                </FormItem>
              )}
            />

            <div className="flex items-center justify-between">
              <FormField
                control={form.control}
                name="rememberMe"
                render={({ field }) => (
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="rememberMe"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label="Remember me"
                    />
                    <label
                      htmlFor="rememberMe"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      Remember me
                    </label>
                  </div>
                )}
              />

              <div className="text-sm">
                <Link
                  href="/forgot-password"
                  className="font-medium text-primary hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <TurnstileWidget onVerify={setTurnstileToken} action="login" />

            <motion.div
              whileHover={{ scale: isRateLimited || login.isPending ? 1 : 1.01 }}
              whileTap={{ scale: isRateLimited || login.isPending ? 1 : 0.99 }}
            >
              <Button type="submit" className="w-full" disabled={login.isPending || isRateLimited}>
                {login.isPending && <AgentDots size="sm" />}
                {isRateLimited ? `Wait ${rateLimitSeconds}s` : 'Sign in'}
              </Button>
            </motion.div>

            <div className="text-center text-sm">
              Don't have an account?{' '}
              <Link
                href="/register"
                className="font-medium text-primary hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded"
              >
                Sign up
              </Link>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">or</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              disabled={login.isPending}
              onClick={() => {
                form.setValue('email', DEMO_EMAIL);
                form.setValue('password', DEMO_PASSWORD);
                login.mutate({ email: DEMO_EMAIL, password: DEMO_PASSWORD } as any, {
                  onSuccess: () => {
                    setIsNavigating(true);
                    window.location.href = '/dashboard';
                  },
                  onError: (error: any) => {
                    toast.error('Demo login failed', {
                      description: error.message || 'Please try again.',
                    });
                  },
                });
              }}
            >
              <Play className="h-4 w-4" />
              Try Demo Account
            </Button>
          </form>
        </Form>
      </div>
    </>
  );
}
