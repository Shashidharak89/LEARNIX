import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = {
  ...canonicalMetadata("/learnix-code/compiler"),
  title: "Compile & Run Programs — Online Compiler | Learnix",
  description: "Run Java, Python, and JavaScript programs in an interactive online compiler with real-time WebSocket console.",
};

export default function Layout({ children }) {
  return children;
}
