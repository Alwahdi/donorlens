'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import {
  HelpCircle,
  MessageSquare,
  Ticket,
  BookOpen,
  Mail,
  Phone,
  ChevronRight,
  Search,
  FileText,
  CreditCard,
  Users,
  Zap,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@dl/ui/components/ui/card';
import { Input } from '@dl/ui/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@dl/ui/components/ui/dialog';
import { SupportChat } from '@/components/help/SupportChat';
import { CreateTicketForm } from '@/components/help/CreateTicketForm';
import { TicketsList } from '@/components/help/TicketsList';

const faqCategories = [
  {
    id: 'general',
    label: 'General',
    icon: HelpCircle,
    faqs: [
      {
        question: 'What is DonorLens?',
        answer:
          'DonorLens is a modern fundraising platform designed to help non-profits manage donors, donations, campaigns, and events all in one place.',
      },
      {
        question: 'How do I get started?',
        answer:
          'Start by adding your organization details in Settings, then invite team members. You can then begin adding donors, creating campaigns, and recording donations.',
      },
      {
        question: 'Is my data secure?',
        answer:
          'Yes, we use industry-standard encryption and security practices. Your data is stored securely and you can export it at any time.',
      },
    ],
  },
  {
    id: 'billing',
    label: 'Billing',
    icon: CreditCard,
    faqs: [
      {
        question: 'How does billing work?',
        answer:
          'We offer monthly and annual billing cycles. You can upgrade, downgrade, or cancel your plan at any time from the Billing page.',
      },
      {
        question: 'Can I get a refund?',
        answer:
          'We offer a 30-day money-back guarantee for annual plans. Contact our support team for refund requests.',
      },
      {
        question: 'What payment methods do you accept?',
        answer: 'We accept all major credit cards (Visa, MasterCard, American Express) and PayPal.',
      },
    ],
  },
  {
    id: 'donors',
    label: 'Donors',
    icon: Users,
    faqs: [
      {
        question: 'How do I add a new donor?',
        answer:
          'Go to the Donors page and click "Add Donor". You can enter their contact information, donor details, and any notes.',
      },
      {
        question: 'Can I import donors from a CSV?',
        answer:
          'Yes, you can import donors using our bulk import feature. Navigate to Donors and look for the Import button.',
      },
      {
        question: 'How do I track donor history?',
        answer:
          'Each donor profile shows their complete donation history, giving patterns, and any notes you have added.',
      },
    ],
  },
  {
    id: 'technical',
    label: 'Technical',
    icon: Zap,
    faqs: [
      {
        question: 'What browsers are supported?',
        answer:
          'We support the latest versions of Chrome, Firefox, Safari, and Edge. Internet Explorer is not supported.',
      },
      {
        question: 'How do I reset my password?',
        answer:
          'Click "Forgot Password" on the login page and follow the instructions sent to your email.',
      },
      {
        question: 'Can I use two-factor authentication?',
        answer: 'Yes, enable 2FA in your Account Settings for enhanced security.',
      },
    ],
  },
];

const quickLinks = [
  { label: 'Knowledge Base', href: '/dashboard/help/kb', icon: BookOpen },
  { label: 'Submit a Ticket', href: '/dashboard/help?tab=tickets', icon: FileText },
  { label: 'Live Chat', href: '/dashboard/help?tab=chat', icon: Zap },
  { label: "What's New", href: '/dashboard/help/whats-new', icon: Sparkles },
];

export default function HelpPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isCreateTicketOpen, setIsCreateTicketOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('general');

  const filteredFaqs = searchQuery
    ? faqCategories.flatMap((cat) =>
        cat.faqs
          .filter(
            (faq) =>
              faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
              faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
          )
          .map((faq) => ({ ...faq, category: cat.label }))
      )
    : null;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Help & Support</h1>
          <p className="text-muted-foreground">
            Find answers, get help, or contact our support team
          </p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card
            className="hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setIsCreateTicketOpen(true)}
          >
            <CardContent className="flex items-center gap-4 p-4">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Ticket className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h3 className="font-medium">Submit a Ticket</h3>
                <p className="text-sm text-muted-foreground">Get help from our team</p>
              </div>
            </CardContent>
          </Card>

          <Card
            className="hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setIsChatOpen(true)}
          >
            <CardContent className="flex items-center gap-4 p-4">
              <div className="p-3 bg-green-100 rounded-lg">
                <MessageSquare className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <h3 className="font-medium">Live Chat</h3>
                <p className="text-sm text-muted-foreground">Chat with support</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-4">
              <div className="p-3 bg-purple-100 rounded-lg">
                <Mail className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <h3 className="font-medium">Email Support</h3>
                <p className="text-sm text-muted-foreground">support@donorlens.ai</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative mb-8">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search for answers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Search Results */}
        {filteredFaqs && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Search Results</CardTitle>
              <CardDescription>
                Found {filteredFaqs.length} result{filteredFaqs.length !== 1 ? 's' : ''}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredFaqs.map((faq, index) => (
                  <div key={index} className="border-b pb-4 last:border-0">
                    <Badge variant="outline" className="mb-2">
                      {faq.category}
                    </Badge>
                    <h4 className="font-medium mb-1">{faq.question}</h4>
                    <p className="text-sm text-muted-foreground">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Main Content */}
        <Tabs defaultValue="faq" className="space-y-6">
          <TabsList>
            <TabsTrigger value="faq">FAQ</TabsTrigger>
            <TabsTrigger value="kb">Knowledge Base</TabsTrigger>
            <TabsTrigger value="tickets">My Tickets</TabsTrigger>
            <TabsTrigger value="contact">Contact Us</TabsTrigger>
          </TabsList>

          <TabsContent value="faq" className="space-y-6">
            {/* FAQ Categories */}
            <div className="flex gap-2 flex-wrap mb-6">
              {faqCategories.map((category) => (
                <Button
                  key={category.id}
                  variant={selectedCategory === category.id ? 'default' : 'outline'}
                  onClick={() => setSelectedCategory(category.id)}
                  className="gap-2"
                >
                  <category.icon className="h-4 w-4" />
                  {category.label}
                </Button>
              ))}
            </div>

            {/* FAQ List */}
            <Card>
              <CardHeader>
                <CardTitle>
                  {faqCategories.find((c) => c.id === selectedCategory)?.label} FAQs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {faqCategories
                    .find((c) => c.id === selectedCategory)
                    ?.faqs.map((faq, index) => (
                      <FAQItem key={index} question={faq.question} answer={faq.answer} />
                    ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <BookOpen className="h-5 w-5 text-primary" />
                  <span className="text-sm font-medium text-foreground">
                    Looking for more detailed guides?
                  </span>
                </div>
                <Link href="/dashboard/help/kb">
                  <Button variant="outline" size="sm" className="gap-1.5">
                    Browse our full Knowledge Base
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="kb" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Knowledge Base
                </CardTitle>
                <CardDescription>Browse detailed articles, guides, and tutorials</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Our Knowledge Base contains in-depth articles covering every aspect of DonorLens,
                  from getting started to advanced configuration.
                </p>
                <Link href="/dashboard/help/kb">
                  <Button className="gap-2">
                    <BookOpen className="h-4 w-4" />
                    Open Knowledge Base
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tickets">
            <TicketsList onCreateNew={() => setIsCreateTicketOpen(true)} />
          </TabsContent>

          <TabsContent value="contact" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Mail className="h-5 w-5" />
                    Email Support
                  </CardTitle>
                  <CardDescription>Send us an email anytime</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    Our support team typically responds within 24 hours.
                  </p>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setIsCreateTicketOpen(true)}
                  >
                    Submit a Request
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Phone className="h-5 w-5" />
                    Phone Support
                  </CardTitle>
                  <CardDescription>Available for Enterprise plans</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    Phone support is available for Enterprise customers during business hours.
                  </p>
                  <Button variant="outline" className="w-full" disabled>
                    Upgrade to Enterprise
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Quick Links</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {quickLinks.map((link) => (
                    <Button
                      key={link.label}
                      variant="outline"
                      className="h-auto py-4 flex-col gap-2"
                      onClick={() => {
                        window.location.href = link.href;
                      }}
                    >
                      <link.icon className="h-5 w-5" />
                      <span>{link.label}</span>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Create Ticket Dialog */}
        <Dialog open={isCreateTicketOpen} onOpenChange={setIsCreateTicketOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Submit a Support Ticket</DialogTitle>
              <DialogDescription>
                Describe your issue and our team will help you resolve it.
              </DialogDescription>
            </DialogHeader>
            <CreateTicketForm onSuccess={() => setIsCreateTicketOpen(false)} />
          </DialogContent>
        </Dialog>

        {/* Support Chat Dialog */}
        <Dialog open={isChatOpen} onOpenChange={setIsChatOpen}>
          <DialogContent className="max-w-lg max-h-[80vh] h-[600px] p-0">
            <DialogHeader className="p-4 border-b">
              <DialogTitle>Live Chat Support</DialogTitle>
              <DialogDescription>Chat with our support team in real-time</DialogDescription>
            </DialogHeader>
            <SupportChat onClose={() => setIsChatOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

function FAQItem({ question, answer }: { question: string; answer: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="border-b last:border-0">
      <button
        role="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between py-4 text-left"
      >
        <span className="font-medium">{question}</span>
        <ChevronRight
          className={`h-5 w-5 text-muted-foreground transition-transform ${isOpen ? 'rotate-90' : ''}`}
        />
      </button>
      {isOpen && (
        <p id={panelId} className="pb-4 text-sm text-muted-foreground">
          {answer}
        </p>
      )}
    </div>
  );
}
