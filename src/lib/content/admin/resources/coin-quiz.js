/**
 * Krishi Quiz questions for BAL Coins in the mobile app (API: /admin/marketing/quiz-questions,
 * backend src/modules/admin/resources/defs/coin-quiz.js). Action ids match the API's.
 * Questions are switched off, never deleted: customers' past answers point to them.
 */
const editAction = { id: "edit", label: "Edit", kind: "form", permission: "edit" };

export const coinQuizResources = {
  "marketing.quizQuestions": {
    title: "Krishi Quiz Questions",
    description:
      "Questions for the daily Krishi Quiz in the app (farmers earn BAL Coins for right answers). Write the right answer and three wrong ones; the app mixes up their order. Crops: leave blank for everyone, or list crops (e.g. wheat, paddy) so those farmers see it first. Changes reach the app within a minute.",
    permission: "marketing.quiz",
    collection: "coinQuizQuestions",
    search: "Search question, answer, topic or crop",
    searchFields: ["question", "correct", "topic", "crops"],
    filterFields: ["status", "topic"],
    tabs: { field: "status", values: ["Active", "Switched off"] },
    defaultSort: "id:asc",
    columns: [
      { key: "code", label: "ID", type: "mono" },
      { key: "question", label: "Question", emphasis: true, sub: "topic", width: 320 },
      { key: "correct", label: "Right answer", width: 180 },
      { key: "crops", label: "Crops" },
      { key: "answers", label: "Answered", type: "number", sortable: true },
      { key: "rightPercent", label: "% right", type: "number", sortable: true },
      { key: "status", label: "Status", type: "status" },
      { key: "updatedAt", label: "Updated", type: "datetime", sortable: true },
    ],
    rowActions: [
      editAction,
      { id: "activate", label: "Switch on", permission: "edit", effect: { set: { status: "Active" } }, when: { field: "status", notIn: ["Active"] } },
      {
        id: "deactivate",
        label: "Switch off",
        permission: "edit",
        tone: "danger",
        effect: { set: { status: "Switched off" } },
        when: { field: "status", in: ["Active"] },
        confirm: { title: "Switch this question off?", description: "Farmers will no longer be asked it. You can switch it back on any time." },
      },
    ],
    bulkActions: [
      { id: "activate", label: "Switch on selected", permission: "edit", effect: { set: { status: "Active" } } },
      { id: "deactivate", label: "Switch off selected", permission: "edit", tone: "danger", effect: { set: { status: "Switched off" } }, confirm: { title: "Switch the selected questions off?" } },
    ],
    form: {
      title: "Quiz question",
      fields: [
        { name: "question", label: "Question", type: "textarea", required: true, maxLength: 500, rows: 3 },
        { name: "correct", label: "Right answer", type: "text", required: true, maxLength: 200 },
        { name: "wrong1", label: "Wrong answer 1", type: "text", required: true, maxLength: 200 },
        { name: "wrong2", label: "Wrong answer 2", type: "text", required: true, maxLength: 200 },
        { name: "wrong3", label: "Wrong answer 3", type: "text", required: true, maxLength: 200 },
        { name: "tip", label: "Tip shown after answering", type: "textarea", maxLength: 500, rows: 2, hint: "One or two lines explaining the right answer." },
        { name: "topic", label: "Topic", type: "text", required: true, maxLength: 60, hint: "e.g. Soil, Fertiliser, Pest, Irrigation, Seeds" },
        { name: "crops", label: "Crops (optional)", type: "text", maxLength: 255, hint: "Blank = every farmer. Or comma separated, e.g. wheat, paddy" },
      ],
    },
  },
};
