"use client";
import React from 'react';

const Footer = () => {
  return (
    <footer className="w-full py-6 px-8 border-t border-slate-200 bg-white/80 backdrop-blur-sm mt-auto">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
        
        {/* Left Side: Branding */}
        <div className="text-slate-900 ml-3.5 font-black uppercase tracking-tighter text-[11px]">
          Shivram Hosiery Factory <span className="text-slate-300 mx-2">|</span> 
          <span className="text-slate-500 font-medium">© {new Date().getFullYear()}</span>
        </div>

        {/* Right Side: Professional Credit */}
        <div className="text-[10px] pr-3.5 font-black uppercase tracking-widest text-slate-400">
          Powered by <a 
            href="https://lalitraj.com" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 transition-all border-b border-transparent hover:border-blue-600"
          >
            Lalit Raj Consulting
          </a>
        </div>

      </div>
    </footer>
  );
};

export default Footer;