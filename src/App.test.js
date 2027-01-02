import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { getProfile } from "./api/userApi";

import { getMealHistory, logMeal } from "./api/mealApi";

import { getFoodPatterns } from "./api/foodApi";
import { getReadings } from "./api/glucoseApi";

jest.mock("./api/foodApi");
jest.mock("./api/glucoseApi");
jest.mock("./api/mealApi");
jest.mock("./api/userApi");

const one = { id: "1", display_name: "Alex", email: "alex@example.com" };
beforeEach(() => {
  jest.resetAllMocks();
  sessionStorage.clear();
  getFoodPatterns.mockResolvedValue([]);
  getReadings.mockResolvedValue({readings:[], hasMore:false});
  getMealHistory.mockResolvedValue({ meals: [], hasMore: false });
  getProfile.mockResolvedValue(one);
});

test("retries a profile failure before showing the journal", async () => {
  getProfile.mockRejectedValueOnce(new Error("Sign in again."));
  render(<App />);
  await screen.findByText("Sign in again.");
  expect(getMealHistory).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Retry"));
  await screen.findByText("Overview");
  expect(screen.queryByLabelText("Active profile")).toBeNull();
});

test("logs a meal for the selected profile", async () => {
  logMeal.mockResolvedValue({ mealId: "m", status: "completed", coaching: {
    nextStep: "Try a new preparation", reason: "Your meal average", disclaimer: "AI estimate"
  }});
  render(<App />);
  await screen.findByText("Overview");
  fireEvent.click(screen.getByText("Log a meal"));
  fireEvent.change(screen.getByLabelText("Meal type"), {target: {value:"Lunch"}});
  fireEvent.change(screen.getByLabelText("What did you eat?"), {target: {value:"Rice and beans"}});
  fireEvent.click(screen.getByText("Save & analyze"));
  await screen.findByText("Your meal average");
  expect(logMeal).toHaveBeenCalledWith({userId:"1", mealText:"Rice and beans", mealType:"lunch"});
});

test("shows the trends empty state and opens Meal Ideas", async () => {
  render(<App />);
  await screen.findByText("Overview");
  fireEvent.click(screen.getByText("Trends"));
  fireEvent.click(screen.getByRole("button", { name: "Meal Ideas" }));
  expect(screen.getByRole("heading", { name: "Meal Ideas" })).toBeInTheDocument();
  expect(screen.queryByText("Analyze Photo")).not.toBeInTheDocument();
});

test.each([
  ["analysis_unavailable", "ai_auth", "rejected the key or model access"],
  ["analysis_unavailable", "ai_rate_limit", "request limit"],
  ["analysis_unavailable", "ai_response", "could not be validated"],
  ["processing_incomplete", "analysis_storage", "database did not confirm"],
  ["processing_incomplete", "food_patterns", "food pattern update"]
])("explains %s at %s without duplicate saves", async (status, issue, expected) => {
  logMeal.mockResolvedValue({ mealId: "saved", status, issue });
  render(<App />);
  await screen.findByText("Overview");
  fireEvent.click(screen.getByText("Log a meal"));
  fireEvent.change(screen.getByLabelText("What did you eat?"), { target: { value: "Brown rice" } });
  fireEvent.click(screen.getByText("Save & analyze"));
  const notice = await screen.findByRole("status");
  expect(notice).toHaveTextContent(expected);
  expect(notice).toHaveTextContent("No need to log it again");
  expect(logMeal).toHaveBeenCalledTimes(1);
});

test("loads saved meals after reload, adds older meals", async () => {
  const first = { mealId: "m1", meal: "Lentil soup", type: "Lunch", fromHistory: true,
    status: "completed", timestamp: "2026-02-01T10:00:00Z", analysis: { macros: { protein: "16 g" } } };
  const older = { ...first, mealId: "m2", meal: "Bread", timestamp: "2026-01-01T08:00:00Z" };
  getMealHistory.mockResolvedValueOnce({ meals: [first], hasMore: true })
    .mockResolvedValueOnce({ meals: [first], hasMore: true })
    .mockResolvedValueOnce({ meals: [older], hasMore: false });
  const view = render(<App />);
  await screen.findByText("Overview");
  await screen.findByText("Lentil soup");
  view.unmount();
  render(<App />);
  await screen.findByText("16 g");
  fireEvent.click(screen.getByText("Load older meals"));
  await screen.findByRole("option", {name: /Bread/});
  expect(getMealHistory).toHaveBeenLastCalledWith(one.id, expect.objectContaining({offset: 1}));
  fireEvent.change(screen.getByRole("combobox", { name: /Meal journal/ }), {target:{value:"m2"}});
  expect(screen.getByText("Bread")).toBeInTheDocument();
  expect(logMeal).not.toHaveBeenCalled();
});

test("retries history failures without resubmitting meals", async () => {
  getMealHistory.mockRejectedValueOnce(new Error("offline"));
  render(<App />);
  await screen.findByText("Overview");
  fireEvent.click(await screen.findByText("Retry history"));
  await screen.findByText("No saved meals yet");
  expect(logMeal).not.toHaveBeenCalled();
});

test("opens meal ideas from an empty journal and logs a first meal directly", async () => {
  logMeal.mockResolvedValue({mealId:"first",status:"completed"});
  render(<App />);
  await screen.findByText("Overview");
  fireEvent.click(await screen.findByText("Get meal ideas"));
  await screen.findByText("Start your meal journal");
  expect(screen.queryByText("Find a food or meal")).toBeNull();
  fireEvent.click(screen.getByText("Log a meal"));
  fireEvent.change(await screen.findByLabelText("What did you eat?"), {target:{value:"Toast"}});
  fireEvent.click(screen.getByText("Save & analyze"));
  await screen.findByText("Toast");
  expect(screen.getByText("Overview")).toHaveAttribute("aria-current","page");
});

test.each(["Foods", "Glucose", "Meal Ideas"])("canceling a first meal keeps %s open", async page => {
  render(<App />);
  await screen.findByText("Overview");
  fireEvent.click(screen.getByText(page));
  fireEvent.click(await screen.findByRole("button", {name:"Log a meal"}));
  await screen.findByRole("dialog");
  fireEvent.click(screen.getByText("Cancel"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByRole("button", {name:page})).toHaveAttribute("aria-current","page");
  expect(logMeal).not.toHaveBeenCalled();
});
