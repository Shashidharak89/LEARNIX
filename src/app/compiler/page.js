import { canonicalMetadata } from "@/lib/site-metadata";
import OnlineCompilerPage from "../learnix-code/compiler/page";

export const metadata = {
  ...canonicalMetadata("/learnix-code/compiler"),
  title: "Compile & Run Programs — Online Compiler | Learnix",
  description: "Run Java, Python, and JavaScript programs in an interactive online compiler with real-time WebSocket console.",
};

export default function RootCompilerPage() {
  return <OnlineCompilerPage />;
}

