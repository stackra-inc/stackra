/**
 * Stackra file contract:
 * Purpose: `HomeScreen`, the shell's own first screen: one button per listed screen the product packages registered,
 *          a plain explanation when none did, and the refusals when some failed, in the device's language.
 * Boundary: presentation and navigation calls only; the screens and words arrive as props.
 * Runtime: react-native
 * Governing contract: ADR 0439 (decision 2); ADR 0436 (decision 3: the chrome is the shell's).
 */
import { Button, Card } from "heroui-native";
import type { ReactElement } from "react";
import { ScrollView, Text, View } from "react-native";

import { titleOf } from "#src/shell/functions/title-of.function";
import type { HomeScreenProps } from "#src/screens/types/home-screen-props.type";

/** The shell's home list. */
export function HomeScreen({
  screens,
  problems,
  messages,
  locale,
  onOpen,
}: HomeScreenProps): ReactElement {
  const listed = screens.filter((screen) => screen.listed !== false);
  return (
    // Uniwind types `className` on core components but not ScrollView's `contentContainerClassName`, so the spacing
    // sits on an inner View (gap and padding are the same on every side, so the layout mirrors cleanly in Arabic).
    <ScrollView contentInsetAdjustmentBehavior="automatic">
      <View className="gap-4 p-4">
        {listed.length === 0 ? (
          <Card>
            <Card.Body>
              <Card.Title>{messages.emptyTitle}</Card.Title>
              <Card.Description>{messages.emptyBody}</Card.Description>
            </Card.Body>
          </Card>
        ) : (
          <Card>
            <Card.Body className="gap-3">
              {listed.map((screen) => (
                <Button key={screen.name} variant="secondary" onPress={() => onOpen(screen.name)}>
                  {titleOf(screen.title, locale)}
                </Button>
              ))}
            </Card.Body>
          </Card>
        )}
        {problems.length === 0 ? null : (
          <Card>
            <Card.Body className="gap-2">
              <Card.Title>{messages.problemsTitle}</Card.Title>
              {problems.map((problem) => (
                <Text key={problem} className="text-sm text-muted">
                  {problem}
                </Text>
              ))}
            </Card.Body>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}
