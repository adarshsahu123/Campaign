'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Check, Sparkles, Zap, Building2, Crown, TrendingUp, X } from 'lucide-react';
import type { SubscriptionPlan, Subscription, CheckoutSession } from '@/types/api';
import { loadRazorpayScript } from '@/lib/razorpay-loader';

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function PricingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [expandedPlans, setExpandedPlans] = useState<Set<string>>(new Set());

  // Fetch plans
  const { data: plansData, isLoading: plansLoading } = useQuery<{ plans: SubscriptionPlan[] }>({
    queryKey: ['billing', 'plans'],
    queryFn: async () => {
      const response = await api.get<{ plans: SubscriptionPlan[] }>('/billing/plans');
      return response;
    },
  });

  // Fetch current subscription
  const { data: subscription } = useQuery<Subscription>({
    queryKey: ['billing', 'subscription'],
    queryFn: async () => {
      const response = await api.get<Subscription>('/billing/subscription');
      return response;
    },
  });

  // Checkout mutation
  const checkoutMutation = useMutation({
    mutationFn: async (plan: SubscriptionPlan) => {
      const response = await api.post<CheckoutSession>('/billing/checkout', {
        planId: plan.id,
        priceId: plan.stripePriceId, // Optional, for Stripe
        successUrl: `${window.location.origin}/billing/success`,
        cancelUrl: `${window.location.origin}/pricing`,
      });
      return response;
    },
    onSuccess: async (data, plan) => {
      if (data.gateway === 'razorpay') {
        await handleRazorpayCheckout(data, plan);
      } else if (data.gateway === 'stripe' && data.url) {
        window.location.href = data.url;
      }
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error?.message || 'Failed to initiate checkout',
        variant: 'destructive',
      });
      setIsProcessing(null);
    },
  });

  const handleRazorpayCheckout = async (checkoutData: CheckoutSession, plan: SubscriptionPlan) => {
    try {
      // Load Razorpay script
      await loadRazorpayScript();

      if (!window.Razorpay) {
        throw new Error('Razorpay SDK failed to load');
      }

      const options = {
        key: checkoutData.keyId,
        subscription_id: checkoutData.subscriptionId,
        name: 'VIZIQO',
        description: 'Subscription Payment',
        handler: async function (response: any) {
          // Payment successful
          toast({
            title: 'Payment Successful',
            description: 'Your subscription has been activated',
          });
          queryClient.invalidateQueries({ queryKey: ['billing'] });
          router.push('/settings/billing');
        },
        prefill: {
          // You can prefill user details here
        },
        theme: {
          color: '#6366f1',
        },
        modal: {
          ondismiss: function () {
            setIsProcessing(null);
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error?.message || 'Failed to load payment gateway',
        variant: 'destructive',
      });
      setIsProcessing(null);
    }
  };

  const handleSelectPlan = async (plan: SubscriptionPlan) => {
    if (subscription?.plan === plan.id) {
      toast({
        title: 'Already on this plan',
        description: 'You are already subscribed to this plan',
      });
      return;
    }

    setIsProcessing(plan.id);
    checkoutMutation.mutate(plan);
  };

  const getPlanIcon = (planId: string) => {
    const icons: Record<string, React.ComponentType<{ className?: string }>> = {
      TRIAL: Sparkles,
      STARTER: Zap,
      GROWTH: TrendingUp,
      PRO: Crown,
      AGENCY: Building2,
      ENTERPRISE: Building2,
    };
    return icons[planId] || Sparkles;
  };

  const formatCurrency = (amount: number, currency: string = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const plans = plansData?.plans || [];

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Choose Your Plan</h1>
          <p className="text-muted-foreground">Select the perfect plan for your business needs</p>
        </div>

        {plansLoading ? (
          <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-4 w-32 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-12 w-full" />
              </CardContent>
            </Card>
          ))}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const Icon = getPlanIcon(plan.id);
            const isCurrentPlan = subscription?.plan === plan.id;
            const isProcessingThis = isProcessing === plan.id;

            return (
              <Card
                key={plan.id}
                className={`relative h-full flex flex-col ${
                  plan.popular ? 'border-primary shadow-lg border-2' : ''
                } ${isCurrentPlan ? 'border-green-500 border-2' : ''}`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary">Most Popular</Badge>
                  </div>
                )}
                {isCurrentPlan && (
                  <div className="absolute -top-3 right-4">
                    <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-500">
                      Current
                    </Badge>
                  </div>
                )}

                <CardHeader>
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className="h-5 w-5 text-primary" />
                    <CardTitle>{plan.name}</CardTitle>
                  </div>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-4">
                    <span className="text-3xl font-bold">
                      {plan.price === 0 
                        ? 'Free' 
                        : plan.price === -1 
                        ? 'Custom' 
                        : formatCurrency(plan.price, plan.currency)}
                    </span>
                    {plan.price > 0 && (
                      <span className="text-muted-foreground text-lg">/month</span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 flex-1 flex flex-col">
                  <ul className="space-y-2 flex-1">
                    {(expandedPlans.has(plan.id) ? plan.features : plan.features.slice(0, 6)).map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm">
                        <Check className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                    {plan.features.length > 6 && (
                      <li>
                        <button
                          onClick={() => {
                            const newExpanded = new Set(expandedPlans);
                            if (expandedPlans.has(plan.id)) {
                              newExpanded.delete(plan.id);
                            } else {
                              newExpanded.add(plan.id);
                            }
                            setExpandedPlans(newExpanded);
                          }}
                          className="text-sm text-primary hover:text-primary/80 hover:underline transition-colors"
                        >
                          {expandedPlans.has(plan.id) 
                            ? 'Show less' 
                            : `+${plan.features.length - 6} more features`}
                        </button>
                      </li>
                    )}
                  </ul>

                  <Button
                    className="w-full mt-auto"
                    variant={plan.popular ? 'default' : 'outline'}
                    disabled={isCurrentPlan || isProcessingThis || plan.price === -1}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    {isProcessingThis
                      ? 'Processing...'
                      : isCurrentPlan
                      ? 'Current Plan'
                      : plan.price === -1
                      ? 'Contact Sales'
                      : plan.price === 0
                      ? 'Get Started'
                      : 'Select Plan'}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
          </div>
        )}

        {/* Feature Comparison */}
        <Card>
          <CardHeader>
            <CardTitle>Plan Comparison</CardTitle>
            <CardDescription>Compare features across all plans</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto -mx-4 px-4">
              <table className="w-full min-w-[600px]">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Feature</th>
                  {plans.map((plan) => (
                    <th key={plan.id} className="text-center p-2">
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="p-2">Contacts</td>
                  {plans.map((plan) => {
                    const contactLimit = plan.limits?.contacts ?? 0;
                    return (
                      <td key={plan.id} className="text-center p-2">
                        {contactLimit === -1
                          ? 'Unlimited'
                          : contactLimit.toLocaleString()}
                      </td>
                    );
                  })}
                </tr>
                <tr className="border-b">
                  <td className="p-2">Email Credits</td>
                  {plans.map((plan) => {
                    const emailLimit = plan.limits.emailCredits ?? plan.limits.emailsPerMonth ?? 0;
                    return (
                      <td key={plan.id} className="text-center p-2">
                        {emailLimit === -1
                          ? 'Unlimited'
                          : emailLimit.toLocaleString()}
                      </td>
                    );
                  })}
                </tr>
                <tr className="border-b">
                  <td className="p-2">SMS Credits</td>
                  {plans.map((plan) => {
                    const smsLimit = plan.limits.smsCredits ?? plan.limits.smsPerMonth ?? 0;
                    return (
                      <td key={plan.id} className="text-center p-2">
                        {smsLimit === -1
                          ? 'Unlimited'
                          : smsLimit.toLocaleString()}
                      </td>
                    );
                  })}
                </tr>
                <tr className="border-b">
                  <td className="p-2">WhatsApp Credits</td>
                  {plans.map((plan) => {
                    const waLimit = plan.limits.waCredits ?? plan.limits.whatsappPerMonth ?? 0;
                    return (
                      <td key={plan.id} className="text-center p-2">
                        {waLimit === -1
                          ? 'Unlimited'
                          : waLimit.toLocaleString()}
                      </td>
                    );
                  })}
                </tr>
                <tr className="border-b">
                  <td className="p-2">Automations</td>
                  {plans.map((plan) => {
                    const automationLimit = plan.limits?.automations ?? 0;
                    return (
                      <td key={plan.id} className="text-center p-2">
                        {automationLimit === -1
                          ? 'Unlimited'
                          : automationLimit}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="p-2">Workspaces</td>
                  {plans.map((plan) => {
                    const workspaceLimit = plan.limits?.workspaces ?? 0;
                    return (
                      <td key={plan.id} className="text-center p-2">
                        {workspaceLimit === -1
                          ? 'Unlimited'
                          : workspaceLimit}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Competitor Comparison */}
        <Card>
          <CardHeader>
            <CardTitle>Why Choose VIZIQO?</CardTitle>
            <CardDescription>See how we compare to other marketing platforms</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto -mx-4 px-4">
              <table className="w-full min-w-[700px]">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-medium">Feature</th>
                    <th className="text-center p-3">
                      <div className="flex items-center justify-center gap-2">
                        <Sparkles className="h-4 w-4 text-primary" />
                        <span className="font-bold text-primary">VIZIQO</span>
                      </div>
                    </th>
                    <th className="text-center p-3 text-muted-foreground">Mailchimp</th>
                    <th className="text-center p-3 text-muted-foreground">HubSpot</th>
                    <th className="text-center p-3 text-muted-foreground">Klaviyo</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b">
                    <td className="p-3">Starting Price (INR)</td>
                    <td className="text-center p-3 font-semibold text-primary">₹299/mo</td>
                    <td className="text-center p-3 text-muted-foreground">₹770/mo</td>
                    <td className="text-center p-3 text-muted-foreground">₹3,700/mo</td>
                    <td className="text-center p-3 text-muted-foreground">₹1,650/mo</td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-3">Email + SMS + WhatsApp</td>
                    <td className="text-center p-3"><Check className="h-5 w-5 text-green-500 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                    <td className="text-center p-3 text-xs text-muted-foreground">Add-on</td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-3">AI-Powered Automation</td>
                    <td className="text-center p-3"><Check className="h-5 w-5 text-green-500 mx-auto" /></td>
                    <td className="text-center p-3 text-xs text-muted-foreground">Basic</td>
                    <td className="text-center p-3"><Check className="h-5 w-5 text-green-500 mx-auto" /></td>
                    <td className="text-center p-3 text-xs text-muted-foreground">Limited</td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-3">Indian Payment Gateway</td>
                    <td className="text-center p-3"><Check className="h-5 w-5 text-green-500 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-3">INR Pricing (No FX)</td>
                    <td className="text-center p-3"><Check className="h-5 w-5 text-green-500 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-3">WhatsApp Business API</td>
                    <td className="text-center p-3"><Check className="h-5 w-5 text-green-500 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                    <td className="text-center p-3 text-xs text-muted-foreground">Add-on</td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-3">Multi-Workspace (Agency)</td>
                    <td className="text-center p-3"><Check className="h-5 w-5 text-green-500 mx-auto" /></td>
                    <td className="text-center p-3 text-xs text-muted-foreground">Enterprise</td>
                    <td className="text-center p-3 text-xs text-muted-foreground">Enterprise</td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                  </tr>
                  <tr>
                    <td className="p-3">Local Support (IST)</td>
                    <td className="text-center p-3"><Check className="h-5 w-5 text-green-500 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                    <td className="text-center p-3"><X className="h-5 w-5 text-muted-foreground/50 mx-auto" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground mt-4 text-center">
              * Prices are approximate and may vary. Last updated December 2024.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

