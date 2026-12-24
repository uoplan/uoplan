import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { planner, restart } from "../state/planner";
import { setLanguage } from "../state/text";
import { wipe } from "./device";

const APP = "./src/app";

beforeEach(async () => {
  wipe();
  await act(async () => {
    setLanguage("en");
    restart("uottawa");
  });
});

/** Opens a page. */
const open = async (initialUrl: string) => {
  await renderRouter(APP, { initialUrl });
};
const press = async (name: string | RegExp) => {
  await fireEvent.press(await screen.findByRole("button", { name }));
};
const add = (code: string) => act(() => planner.add(code));

test("adds a course and shows it in the week", async () => {
  await open("/");
  await screen.findByText("What are you taking in Winter 2027?");
  await press("Add a course");
  await fireEvent.changeText(await screen.findByPlaceholderText(/^Search by/), "csi 2110");
  await press(/CSI 2110/);
  expect(await screen.findByText("1 of 2")).toBeOnTheScreen();
  await press("Next timetable");
  expect(await screen.findByText("2 of 2")).toBeOnTheScreen();
  expect(planner.plan.courses).toEqual(["CSI 2110"]);
});

test("a class opens its course, where it can be removed", async () => {
  await add("CSI 2132");
  await open("/");
  const [block] = await screen.findAllByRole("button", { name: /^CSI 2132,/ });
  await fireEvent.press(block);
  await press("Remove");
  await waitFor(() => expect(planner.plan.courses).toEqual([]));
});

test("says when nothing fits, and what to give up", async () => {
  await add("CSI 2132");
  await act(() => planner.block([{ day: 3, start: 780, end: 900 }]));
  await open("/");
  expect(await screen.findByText("No fit")).toBeOnTheScreen();
  expect(
    await screen.findByText(/^CSI.2132 always overlaps a time you blocked$/),
  ).toBeOnTheScreen();
  await press("Clear blocked time");
  await waitFor(() => expect(screen.queryByText("No fit")).toBeNull());
});

test("searches courses", async () => {
  await open("/explore");
  const field = await screen.findByPlaceholderText(/^Search by/);
  await fireEvent.changeText(field, "data struct");
  expect(await screen.findByText("CSI 2110")).toBeOnTheScreen();
  await waitFor(() => expect(screen.queryByText("ITI 1121")).toBeNull());
});

test("shows a course with its grades, sections and prerequisites", async () => {
  await open("/explore/course/csi-2110");
  expect(await screen.findByText("Most students get an A or better")).toBeOnTheScreen();
  expect(await screen.findByText("Winter 2027 sections")).toBeOnTheScreen();
  // As a rule, and in the school's own words.
  expect(await screen.findAllByRole("link", { name: "ITI 1121" })).toHaveLength(2);
  await press("Add CSI 2110 to your timetable");
  await waitFor(() => expect(planner.plan.courses).toEqual(["CSI 2110"]));
});

test("shows a professor", async () => {
  await open("/explore/professor/ada-martin");
  expect(await screen.findByText("Courses taught")).toBeOnTheScreen();
});

test("an unknown course is not found", async () => {
  await open("/explore/course/abc-9999");
  expect(await screen.findByText("Nothing is planned at this address.")).toBeOnTheScreen();
});

test("sets a degree and shows what is left", async () => {
  await open("/degree");
  await fireEvent.changeText(await screen.findByPlaceholderText("Search programs"), "comput");
  await press("Honours Computing");
  expect(await screen.findByText("0 of 9 credits done")).toBeOnTheScreen();
  await press(/^Required courses/);
  expect((await screen.findAllByText("ITI 1121")).length).toBeGreaterThan(0);
});

test("shows the important dates", async () => {
  await open("/important-dates-and-deadlines");
  expect(await screen.findByText("Last day to change courses")).toBeOnTheScreen();
  expect(screen.getByText(/^In \d+ days$/)).toBeOnTheScreen();
});

test("speaks French", async () => {
  await act(async () => setLanguage("fr"));
  await open("/");
  expect(
    await screen.findByText("Quels cours suivrez-vous à la session hiver 2027 ?"),
  ).toBeOnTheScreen();
});
