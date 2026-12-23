"use client";

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Home, User, Code, Briefcase, MessageSquare } from 'lucide-react';

export default function Header() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-black/60 backdrop-blur-xl border-b border-white/10">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <a href="/" className="text-2xl font-bold text-white">
            AI Portfolio
          </a>
        </motion.div>
        
        {/* Desktop Navigation */}
        <nav className="hidden md:flex space-x-8">
          {[
            { name: 'Home', href: '/', icon: <Home size={18} /> },
            { name: 'About', href: '#about', icon: <User size={18} /> },
            { name: 'Skills', href: '#skills', icon: <Code size={18} /> },
            { name: 'Projects', href: '#projects', icon: <Briefcase size={18} /> },
            { name: 'Contact', href: '#contact', icon: <MessageSquare size={18} /> },
          ].map((item, index) => (
            <motion.div
              key={item.name}
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 * index }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <a 
                href={item.href} 
                className="text-sm font-medium text-white/70 hover:text-white transition-colors flex items-center gap-2"
              >
                {item.icon}
                {item.name}
              </a>
            </motion.div>
          ))}
        </nav>
      </div>
    </header>
  );
}