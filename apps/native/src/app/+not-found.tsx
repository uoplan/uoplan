import { Screen } from "../frame/Screen";
import { NotFound } from "../ui/Failed";

export default function Missing() {
  return (
    <Screen>
      <NotFound />
    </Screen>
  );
}
