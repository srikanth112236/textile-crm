'use client';

import Link from 'next/link';
import { ShoppingBag, Mail, Phone, MapPin, Facebook, Twitter, Instagram, Linkedin } from 'lucide-react';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand Section */}
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-1.5">
              <span className="font-extrabold text-xl tracking-tighter uppercase">MENTOOS<span className="text-amber-500">.</span></span>
              <span className="text-[9px] font-bold tracking-widest text-amber-600 uppercase bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">MEN'S FASHION</span>
            </Link>
            <p className="text-sm text-muted-foreground">
              Modern men's fashion — fast browsing, easy discovery, secure UPI/Card/COD payment, live tracking & easy exchanges.
            </p>
            <div className="flex space-x-4" role="group" aria-label="Social media">
              <span className="text-muted-foreground" aria-hidden="true" title="Facebook">
                <Facebook className="h-5 w-5" />
              </span>
              <span className="text-muted-foreground" aria-hidden="true" title="Twitter">
                <Twitter className="h-5 w-5" />
              </span>
              <span className="text-muted-foreground" aria-hidden="true" title="Instagram">
                <Instagram className="h-5 w-5" />
              </span>
              <span className="text-muted-foreground" aria-hidden="true" title="LinkedIn">
                <Linkedin className="h-5 w-5" />
              </span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h2 className="font-semibold mb-4">Quick Links</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/products" className="text-muted-foreground hover:text-primary transition-colors">
                  All Products
                </Link>
              </li>
              <li>
                <Link href="/search" className="text-muted-foreground hover:text-primary transition-colors">
                  Search
                </Link>
              </li>
              <li>
                <Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-muted-foreground hover:text-primary transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Service */}
          <div>
            <h2 className="font-semibold mb-4">Customer Service</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/shipping" className="text-muted-foreground hover:text-primary transition-colors">
                  Shipping Info
                </Link>
              </li>
              <li>
                <Link href="/returns" className="text-muted-foreground hover:text-primary transition-colors">
                  Returns
                </Link>
              </li>
              <li>
                <Link href="/faq" className="text-muted-foreground hover:text-primary transition-colors">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href="/support" className="text-muted-foreground hover:text-primary transition-colors">
                  Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h2 className="font-semibold mb-4">Contact Us</h2>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start space-x-3">
                <Mail className="h-4 w-4 mt-0.5 text-muted-foreground" />
                <span className="text-muted-foreground">support@mentoos.in</span>
              </li>
              <li className="flex items-start space-x-3">
                <Phone className="h-4 w-4 mt-0.5 text-muted-foreground" />
                <span className="text-muted-foreground">
                  <a href="tel:+918217643770" className="hover:text-primary">+91 82176 43770</a>
                  {' '}· WhatsApp support · Track order with order no + mobile
                </span>
              </li>
              <li className="flex items-start space-x-3">
                <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground" />
                <span className="text-muted-foreground">Mentoos · India · COD confirmation ₹99 · Free shipping over ₹999</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-8 pt-8 border-t flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
          <p className="text-sm text-muted-foreground">
            © {currentYear} Mentoos Men's Fashion. All rights reserved.
          </p>
          <div className="flex space-x-6 text-sm">
            <Link href="/privacy" className="text-muted-foreground hover:text-primary transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-muted-foreground hover:text-primary transition-colors">
              Terms of Service
            </Link>
            <Link href="/cookies" className="text-muted-foreground hover:text-primary transition-colors">
              Cookie Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

