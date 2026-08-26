import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { InteractiveMap } from '../common/InteractiveMap';
import { PROPERTIES } from '../../data/mockData';
import { Phone, Mail, MapPin, Send, MessageSquare } from 'lucide-react';

export const ContactPage: React.FC = () => {
  const { addToast, siteContent } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addToast('Message Sent!', 'Our support team will reply shortly.', 'success');
    setName('');
    setEmail('');
    setMessage('');
  };

  // No min-h-screen: the app shell is already `min-h-screen flex flex-col` with
  // a `flex-1` main, so the footer already sits at the viewport bottom on tall
  // screens. A second 100vh floor here pushed it a whole screen further down.
  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-6 pb-10 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
            {siteContent.contactPage.title}
          </h1>
          <p className="text-xs text-slate-500">
            {siteContent.contactPage.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-4 bg-white dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Send Us a Direct Message</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Your Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Kevin Otieno"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="kevin@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">How can we help?</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Ask about caretaker verification, landlord listing, or M-Pesa payments..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs mt-1"
                />
              </div>
              <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition-colors">
                Send Message
              </button>
            </form>
          </div>

          <div className="space-y-6">
            <div className="p-6 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-4 bg-white dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Headquarters & Contact Details</h3>
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{siteContent.contactPage?.officeAddress || siteContent.footer.officeLocation || '5th Floor, Greenhouse Building, Ngong Road, Nairobi'}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{siteContent.contactPage?.phone || siteContent.footer.supportPhone || '+254 700 123 456'}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{siteContent.contactPage?.email || siteContent.footer.supportEmail || 'support@kejahunt.co.ke'}</span>
                </div>
              </div>
            </div>

            <InteractiveMap properties={[PROPERTIES[0]]} height="h-[250px]" />
          </div>
        </div>
      </div>
    </div>
  );
};
