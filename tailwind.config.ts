import type { Config } from "tailwindcss"; 
 
import typography from '@tailwindcss/typography';

 const config: Config = { 
   darkMode: 'class',
   content: [ 
    // 关键是下面这几行，包含项目根目录下的所有相关文件夹 
    "./app/**/*.{js,ts,jsx,tsx,mdx}", 
    "!./app/api/**/*",
    "./public/**/*.svg", 
  ], 
   theme: { 
    extend: { 
      colors: { 
        background: "var(--background)", 
        foreground: "var(--foreground)", 
        'cyan-bright': '#00FFCC',
        'cyan-light': '#E0FFFF',
        'blue-vivid': '#0091FF',
      }, 
      fontFamily: {
        wenyi: ["var(--font-zcool-wenyi)", "sans-serif"],
      },
      animation: {
        'gradient': 'gradient 3s linear infinite',
      },
      keyframes: {
        gradient: {
          '0%, 100%': {
            'background-size': '200% 200%',
            'background-position': 'left center'
          },
          '50%': {
            'background-size': '200% 200%',
            'background-position': 'right center'
          },
        },
      },
    }, 
  }, 
   plugins: [
    typography,
  ], 
 }; 
 export default config;
