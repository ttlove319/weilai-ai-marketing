
'use client';

import { motion } from 'framer-motion';
import { ExternalLink } from 'lucide-react';
import { ProjectsSection as ProjectsData } from '../data';

interface ProjectsSectionProps {
  data: ProjectsData;
}

export default function ProjectsSection({ data }: ProjectsSectionProps) {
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
        <p className="text-gray-400 mt-4 max-w-2xl mx-auto">{data.subtitle}</p>
      </motion.div>

      <div className="grid md:grid-cols-3 gap-8 mb-12">
        {data.items.map((project, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: idx * 0.1 }}
            className="group relative rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden hover:border-cyan-500/30 transition-all"
          >
            <div className="aspect-video overflow-hidden">
              <img 
                src={project.imageUrl} 
                alt={project.title} 
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
            </div>
            <div className="p-6">
              <h3 className="text-xl font-bold text-white mb-2">{project.title}</h3>
              <p className="text-gray-400 text-sm mb-4 line-clamp-2">{project.description}</p>
              <div className="flex flex-wrap gap-2">
                {project.tags.map((tag, tIdx) => (
                  <span key={tIdx} className="px-2 py-1 rounded-md bg-slate-800 text-xs text-cyan-400 font-medium">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="text-center">
        <motion.a
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          href="/projects"
          className="inline-flex items-center gap-2 px-8 py-3 rounded-full border border-slate-700 hover:bg-slate-800 hover:text-white text-gray-400 transition-colors"
        >
          查看更多项目 <ExternalLink size={16} />
        </motion.a>
      </div>
    </section>
  );
}
