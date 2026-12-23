import React from "react";
import { ContentData } from "../types";
import Image from 'next/image';

import UpdatesList from "../components/UpdatesList";
import ThoughtsList from "../components/ThoughtsList";
import AIImageEditor from "../components/AIImageEditor";

export const generatePageContents = (data: ContentData): Record<string, React.ReactNode> => {
  if (!data) return {};

  return {
    aimg: (
      <AIImageEditor />
    ),
    home: (
      <div className="space-y-4">
        {data.home?.paragraphs?.map((p, i) => <p key={i}>{p}</p>)}
      </div>
    ),
    intro: (
      <div className="flex flex-col md:flex-row gap-6 items-start">
        <div className="flex-shrink-0">
          {data.intro?.avatar ? (
            <div className="w-24 h-24 rounded-full overflow-hidden shadow-lg border-2 border-white/10 relative">
                <Image 
                  src={data.intro.avatar} 
                  alt={data.intro.name || "Avatar"} 
                  fill
                  className="object-cover"
                />
            </div>
          ) : (
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg border-2 border-white/10">
                <span className="text-3xl font-bold text-white">
                {data.intro?.name ? data.intro.name.charAt(0) : "Me"}
                </span>
            </div>
          )}
        </div>
        <div className="flex-1">
          {data.intro?.name && (
            <h3 className="text-2xl font-bold text-white mb-4">{data.intro.name}</h3>
          )}
          <div className="space-y-4">
            {data.intro?.paragraphs?.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </div>
      </div>
    ),
    updates: (
      <UpdatesList updates={data.updates || []} />
    ),
    thoughts: (
      <ThoughtsList thoughts={data.thoughts || []} />
    ),
    skills: (
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white/5 p-4 rounded-lg">
          <h3 className="font-bold text-purple-400 mb-2">Frontend</h3>
          <ul className="list-disc list-inside text-sm">
            {data.skills?.frontend?.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
        <div className="bg-white/5 p-4 rounded-lg">
          <h3 className="font-bold text-blue-400 mb-2">AI / Backend</h3>
          <ul className="list-disc list-inside text-sm">
            {data.skills?.backend?.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
      </div>
    ),
    contact: (
      <div className="flex flex-col md:flex-row gap-6 items-start">
        <div className="space-y-4 flex-1">
          <p>有兴趣合作或者通过 AI 交流想法？</p>
          <div className="flex items-center gap-2">
            <span className="font-bold">Email:</span>
            <a href={`mailto:${data.contact?.email}`} className="text-blue-400 hover:underline">{data.contact?.email}</a>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold">GitHub:</span>
            <a href={data.contact?.githubLink} target="_blank" className="text-blue-400 hover:underline">{data.contact?.github}</a>
          </div>
        </div>
        {data.contact?.qrCode && (
          <div className="flex-shrink-0">
            <div className="w-32 h-32 bg-white p-2 rounded-lg shadow-lg relative">
              <Image 
                src={data.contact.qrCode} 
                alt="Contact QR Code" 
                fill
                className="object-contain p-2"
              />
            </div>
          </div>
        )}
      </div>
    ),
  };
};
