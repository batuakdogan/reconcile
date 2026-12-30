import { GeistSans } from "geist/font/sans";
import "./style.css";
export const metadata = {
  title: "Reconcile · Invoice workspace",
  description: "Local three-way invoice matching demo",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.className}>
      <body>{children}</body>
    </html>
  );
}
