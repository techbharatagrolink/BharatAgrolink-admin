import { ResourcePage } from "@/components/admin/resource/resource-page";

export const metadata = { title: "Krishi Quiz Questions" };

/** Daily Krishi Quiz questions for BAL Coins in the app: add, edit, switch on or off. */
export default async function QuizQuestionsPage({ searchParams }) {
  return <ResourcePage resourceKey="marketing.quizQuestions" pathname="/admin/marketing/quiz-questions" searchParams={await searchParams} />;
}
