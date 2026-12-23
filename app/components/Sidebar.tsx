"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Menu, Home, User, Activity, Wrench, Phone, X } from "lucide-react";
import ContentModal from "./ContentModal";
import { generatePageContents } from "../utils/menuData";
import { ContentData } from "../types";

const menuItems = [
  { name: "主页", icon: Home, id: "home" },
  { name: "简介", icon: User, id: "intro" },
  { name: "动态", icon: Activity, id: "updates" },
  { name: "技能", icon: Wrench, id: "skills" },
  { name: "联系", icon: Phone, id: "contact" },
];

export default function Sidebar({ contentData }: { contentData?: ContentData }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<{title: string, content: React.ReactNode} | null>(null);

  const pageContents = contentData ? generatePageContents(contentData) : {};

  return (
    <>
      <ContentModal 
        isOpen={!!activeModal} 
        onClose={() => setActiveModal(null)}
        title={activeModal?.title || ""}
        content={activeModal?.content}
      />
      <motion.nav
        initial={{ width: "80px" }}
      animate={{ 
        width: isOpen ? "240px" : "80px",
        transition: { type: "spring", stiffness: 300, damping: 30 }
      }}
      // 这里的 z-50 确保它永远在最上层
      className="fixed left-0 top-0 h-full bg-black/40 backdrop-blur-xl border-r border-white/10 z-50 shadow-2xl overflow-hidden text-white"
    >
      <div className="flex flex-col h-full p-4">
        {/* 顶部开关按钮 - 强制透明背景，白色图标 */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="mb-10 p-2 text-white hover:bg-white/10 rounded-full w-12 h-12 flex items-center justify-center transition-all"
        >
          {isOpen ? <X size={28} /> : <Menu size={28} />}
        </button>

        {/* 菜单列表 */}
        <div className="flex flex-col space-y-8 pl-1">
          {menuItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center text-white/70 hover:text-white hover:translate-x-1 transition-all cursor-pointer group"
              onClick={() => {
                setActiveModal({
                  title: item.name,
                  content: pageContents[item.id]
                });
              }}
            >
              <div className="min-w-[40px] flex justify-center">
                <item.icon size={26} className="group-hover:scale-110 transition-transform" />
              </div>
              
              {/* 文字部分 */}
              <motion.span
                animate={{ opacity: isOpen ? 1 : 0, display: isOpen ? "block" : "none" }}
                className="whitespace-nowrap ml-4 text-lg font-light tracking-wider"
              >
                {item.name}
              </motion.span>
            </div>
          ))}
        </div>
      </div>
    </motion.nav>
    </>
  );
}