"use client";
import Sidebar from "./Layout/Sidebar";
import Footer from "./Footer";

export default function LayoutWrapper({ children }) {
  return (
    <div className="flex min-h-screen overflow-x-hidden">
      {/* 1. Sidebar is fixed (usually w-64) */}
      <Sidebar />

      {/* 2. Main Container: ml-64 to clear the sidebar and flex-col for the footer */}
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        
        {/* 3. The main area grows to fill available space, pushing footer down */}
        <main className="flex-grow p-4 md:p-8">
          {children}
        </main>

        {/* 4. Footer will now sit perfectly at the bottom */}
        <Footer />
      </div>
    </div>
  );
}