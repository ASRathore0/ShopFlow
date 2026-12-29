import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield, FileText, Trash2, Mail } from 'lucide-react';

const CONTACT_EMAIL = 'amit.btechcse@gmail.com';
const SITE_NAME = 'ShopsFlow';
const DOMAIN = 'https://shopsflow.in';
const LAST_UPDATED = 'December 29, 2026';

const CONTENT = {
  privacy: {
    title: 'Privacy Policy',
    icon: Shield,
    intro: `This Privacy Policy explains how ${SITE_NAME} (${DOMAIN}) collects, uses, and protects your information when you browse a store, request assistance, or receive digital billing receipts including via WhatsApp.`,
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'When you interact with a store powered by ShopsFlow, we may collect your name, phone number, billing address, purchase details, and digital receipt records.',
      },
      {
        heading: '2. How We Use Your Information',
        body: 'We use this information solely to generate and deliver bills/receipts, provide payment reminders for due invoices, assist you in-store, and operate the retail management platform.',
      },
      {
        heading: '3. WhatsApp Cloud API Messaging',
        body: 'If you provide your phone number during checkout, the store may send your official digital bill, payment confirmation, or due reminder to your WhatsApp number via the Meta WhatsApp Cloud API. We do not sell or share your phone number with third-party marketers.',
      },
      {
        heading: '4. Data Retention & Security',
        body: 'We retain transaction and receipt data only as long as necessary for accounting, warranty, and legal compliance. Reasonable technical and organizational safeguards are used to protect your data.',
      },
      {
        heading: '5. Your Rights & Contact',
        body: `You may request access, correction, or deletion of your personal data at any time by contacting us at ${CONTACT_EMAIL}.`,
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    icon: FileText,
    intro: `By accessing or using ${SITE_NAME} (${DOMAIN}) and its associated digital storefront and billing services, you agree to these Terms of Service.`,
    sections: [
      {
        heading: '1. Use of the Platform',
        body: 'ShopsFlow provides physical retail stores with digital product catalogs, in-store customer assistance requests, point-of-sale billing, and automated digital receipt delivery.',
      },
      {
        heading: '2. Digital Bills & WhatsApp Delivery',
        body: 'Digital bills and payment reminders sent via WhatsApp or web links represent official transaction records issued by the respective merchant. Exchange and return policies shown on the bill are set solely by the merchant.',
      },
      {
        heading: '3. Merchant & User Responsibilities',
        body: 'Users agree to provide accurate contact information (such as a valid phone number) when requesting digital receipts. Misuse, unauthorized access, or automated abuse of the platform is prohibited.',
      },
      {
        heading: '4. Availability & Updates',
        body: 'We strive to keep ShopsFlow available and accurate, but uninterrupted service is not guaranteed. We may update these terms from time to time; continued use constitutes acceptance of the updated terms.',
      },
      {
        heading: '5. Contact Information',
        body: `For questions regarding these Terms of Service, please email ${CONTACT_EMAIL}.`,
      },
    ],
  },
  deletion: {
    title: 'User Data Deletion Instructions',
    icon: Trash2,
    intro: `At ${SITE_NAME} (${DOMAIN}), you have full control over your personal data. Follow the steps below if you would like your phone number, customer profile, or WhatsApp messaging data deleted.`,
    sections: [
      {
        heading: '1. Submit a Deletion Request',
        body: `Send an email to ${CONTACT_EMAIL} with the subject line "Data Deletion Request".`,
      },
      {
        heading: '2. Information to Include',
        body: 'Please include your full name, the phone number (with country code) used at checkout or with WhatsApp, and the store name (if known) so we can locate your records accurately.',
      },
      {
        heading: '3. Verification & Processing',
        body: 'We will verify your request and permanently delete or anonymize your personal contact data within 7 business days, except where minimal invoice records must be retained by law for tax or accounting purposes.',
      },
      {
        heading: '4. Confirmation',
        body: 'Once your request is complete, we will send you a confirmation email.',
      },
    ],
  },
};

export default function LegalPage({ type = 'privacy' }) {
  const page = CONTENT[type] || CONTENT.privacy;
  const Icon = page.icon;

  useEffect(() => {
    document.title = `${page.title} | ${SITE_NAME}`;
    window.scrollTo(0, 0);
  }, [page.title]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {SITE_NAME}
        </Link>

        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm p-6 sm:p-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Icon className="w-5 h-5" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{page.title}</h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mb-6">
            Last updated: {LAST_UPDATED}
          </p>

          <p className="text-sm sm:text-base text-slate-700 dark:text-zinc-300 leading-relaxed mb-8">
            {page.intro}
          </p>

          <div className="space-y-6">
            {page.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
                  {section.heading}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              <Mail className="w-4 h-4" />
              {CONTACT_EMAIL}
            </a>
            <div className="flex flex-wrap gap-4">
              <Link to="/privacy-policy" className="hover:text-slate-900 dark:hover:text-white">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-slate-900 dark:hover:text-white">
                Terms of Service
              </Link>
              <Link to="/data-deletion" className="hover:text-slate-900 dark:hover:text-white">
                Data Deletion
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
