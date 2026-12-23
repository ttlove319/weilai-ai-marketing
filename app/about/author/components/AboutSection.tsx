
'use client';

import { motion } from 'framer-motion';
import { Code, Palette, Rocket, Heart, LucideIcon } from 'lucide-react';
import * as Icons from 'lucide-react';
import { AboutSection as AboutData } from '../data';

interface AboutSectionProps {
  data: AboutData;
}

const getIcon = (name: string): LucideIcon => {
  return (Icons as any)[name] || Code;
};

export default function AboutSection({ data }: AboutSectionProps) {
  return (
    <section id="about-section" className="py-20 px-4 max-w-7xl mx-auto">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-center mb-16"
      >
        <h2 className="text-3xl md:text-4xl font-bold mb-4">
          {data.title}
          <div className="h-1 w-16 bg-gradient-to-r from-cyan-400 to-purple-600 mx-auto mt-2 rounded-full"></div>
        </h2>
      </motion.div>

      <div className="grid md:grid-cols-2 gap-12 items-start mb-20">
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          className="relative rounded-3xl overflow-hidden aspect-[4/3] group sticky"
        >
          <img 
            src={data.imageUrl} 
            alt="About Me" 
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent"></div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 50 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          className="space-y-8"
        >
          <div className="space-y-6">
            <p className="text-lg text-gray-300 leading-relaxed">
              {data.description}
            </p>
            {data.details.map((detail, idx) => (
               <p key={idx} className="text-gray-400 leading-relaxed">
                 {detail}
               </p>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-4">
            {data.cards.map((card, idx) => {
              const Icon = getIcon(card.icon);
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.1 }}
                  className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800 hover:border-cyan-500/30 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center mb-3 text-cyan-400 group-hover:scale-110 transition-transform">
                    <Icon size={20} />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1">{card.title}</h3>
                  <p className="text-gray-400 text-xs">{card.description}</p>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
