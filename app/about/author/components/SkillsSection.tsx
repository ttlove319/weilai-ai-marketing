
'use client';

import { motion } from 'framer-motion';
import { SkillsSection as SkillsData } from '../data';

interface SkillsSectionProps {
  data: SkillsData;
}

export default function SkillsSection({ data }: SkillsSectionProps) {
  const getTagColor = (tag: string) => {
    const colors = [
      'bg-cyan-900/50 text-cyan-300 border-cyan-700/50 hover:bg-cyan-800/50 hover:border-cyan-500',
      'bg-purple-900/50 text-purple-300 border-purple-700/50 hover:bg-purple-800/50 hover:border-purple-500',
      'bg-blue-900/50 text-blue-300 border-blue-700/50 hover:bg-blue-800/50 hover:border-blue-500',
      'bg-indigo-900/50 text-indigo-300 border-indigo-700/50 hover:bg-indigo-800/50 hover:border-indigo-500',
      'bg-pink-900/50 text-pink-300 border-pink-700/50 hover:bg-pink-800/50 hover:border-pink-500',
      'bg-teal-900/50 text-teal-300 border-teal-700/50 hover:bg-teal-800/50 hover:border-teal-500',
    ];
    let hash = 0;
    for (let i = 0; i < tag.length; i++) {
        hash = tag.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % colors.length;
    return colors[index];
  };

  return (
    <section className="py-20 px-4 max-w-7xl mx-auto">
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

      <div className="grid md:grid-cols-3 gap-8 mb-20">
        {data.categories.map((category, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: idx * 0.1 }}
            className="p-8 rounded-3xl bg-slate-900/30 border border-slate-800 hover:bg-slate-900/50 transition-colors"
          >
            <h3 className="text-xl font-bold text-cyan-400 mb-6 flex items-center gap-2">
               <span className="w-2 h-6 bg-purple-500 rounded-full"></span>
               {category.category}
            </h3>
            <div className="flex flex-wrap gap-3">
              {category.items.map((skill, sIdx) => (
                <motion.div 
                   key={sIdx}
                   whileHover={{ scale: 1.05 }}
                   className={`px-3 py-1.5 rounded-lg border text-sm transition-all cursor-default ${getTagColor(skill.name)}`}
                >
                  {skill.name}
                </motion.div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {data.stats.map((stat, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: idx * 0.1 }}
            className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800 text-center"
          >
            <div className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400 mb-2">
              {stat.value}
            </div>
            <div className="text-gray-500 text-sm font-medium">{stat.label}</div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
