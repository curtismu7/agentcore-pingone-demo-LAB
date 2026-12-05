// What the Help dialog says. Plain, and as hedged as the rest of the lab (rule 2): what was measured, what is simulated, what is UNVERIFIED.
export const HELP_SECTIONS = [
  {
    heading: "What this lab is",
    body: "An AI agent on AWS Bedrock AgentCore Runtime whose identity comes from PingOne, shown in mock only: the M2M flow (the agent's own token), the USER_FEDERATION flow (3LO: a real human login through the agent), and downstream on-behalf-of delegation. Everything here is simulated — nothing calls a real AgentCore account, PingOne environment, AWS API or tenant, and nothing leaves your machine. Where a shape comes from a real build we name the source; everything else is labelled lab-invented or lab reading."
  },
  {
    heading: "Measured vs UNVERIFIED",
    body: "A few things were measured on real builds and are labelled as such (for example: with oauth2_flow=\"M2M\" the AgentCore call returns accessToken directly, verified on bedrock-agentcore SDK 1.21.0; act must be an object such as {\"sub\": \"...\"}, verified live 2026-10-26). The claim rule and the order of the six checks are the lab's own model of a downstream policy — inferred, not observed on a real tenant. Real mode, when configured, mints a genuine short-lived PingOne token through AWS AgentCore Identity; the scenario gate itself stays the mock model. Nothing on this page is a statement about product defaults, detection quality or licensing."
  },
  {
    heading: "How to use the page",
    body: [
      "The nav tabs are: \"Agent run\", \"M2M gate\", \"USER_FEDERATION (3LO)\", \"On-behalf-of\", \"Real\", \"Diagram\", \"Talk track\". The legacy scenario tabs run their listed cases directly. Agent run is the default chat interface: pick a prompt or type its equivalent listed title or scenario ID to drive only the five existing M2M cases. Its answer and evidence come from the engine, and unknown text sends no request. Its three recorded hops are in-process mock steps, not proof of live validation; 3LO and OBO remain in their own tabs with no invented chat hops.",
      "In the shell header: Mock/Real, industry, Present (P), Talk-track dialog, Shelf, View (theme and text size), Info (version), Help, Reset and the shelf verification mark. At phone width Menu contains the sections, industry picker and tools. The Talk-track page, floating Talk-track dialog, and Present inline script are separate views of the lab's script.",
      "The page opens on a MOCK or REAL modal that names the current mode (once per mode per browser session; the Mock/Real switch and the header badge keep showing it). On the On-behalf-of tab a release banner appears on top of the page."
    ]
  },
  {
    heading: "Mode honesty",
    body: "Mock mode (the default) simulates the token, the claims evaluation and every check inside this app process. Real mode, once configured, uses a real PingOne token on the Real tab only — the scenario gate is still the mock model. If Real is not configured the toggle explains why and stays on Mock."
  },
  {
    heading: "Reset and privacy",
    body: "Reset clears your workspace's evaluations, restores the modelled gateway, and puts the diagram boxes back. Your typed text and runs stay in this browser's workspace; nothing is sent anywhere the MOCK or REAL modal does not name."
  }
];
