import "./globals.css";
// 🟢 30-YEAR INSIGHT: Removed Google Font import to stop network timeout errors
import LayoutWrapper from "../components/LayoutWrapper";

export const metadata = {
  title: "Shivram ERP",
  description: "Factory Management System",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* Standard head tags can go here */}
      </head>
      {/* 🟢 FIXED: Added suppressHydrationWarning to prevent console errors */}
      {/* 🟢 FIXED: Using system font stack for maximum speed on EC2 */}
      <body 
        className="antialiased font-sans bg-slate-50 text-slate-900 min-h-screen" 
        suppressHydrationWarning={true}
      >
        <LayoutWrapper>
          {children}
        </LayoutWrapper>
      </body>
    </html>
  );
}