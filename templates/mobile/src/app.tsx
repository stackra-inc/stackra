/**
 * Stackra file contract:
 * Purpose: the root component of the stackra/mobile@0 line: gesture handling, the HeroUI Native provider and a native
 *          stack whose first screen is the shell's home list and whose other screens are the ones the product
 *          packages registered (`useShellStart`), themed from the Stackra tokens and laid out in the device's
 *          language direction.
 * Boundary: composes providers and the navigator; owns no product screen and no data. Runs in Expo Go: every native
 *           module it uses ships in Expo Go, and the capability modules load only from the packages that need them.
 * Runtime: react-native
 * Governing contract: ADR 0439 (decisions 1 to 3); ADR 0436 (decision 3); ADR 0295 (decision 10).
 */
import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { HeroUINativeProvider, useThemeColor } from "heroui-native";
import type { ComponentType, ReactElement } from "react";
import { ActivityIndicator, useColorScheme, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { HomeScreen } from "#src/screens/home-screen";
import { titleOf } from "#src/shell/functions/title-of.function";
import { useShellStart } from "#src/shell/hooks/use-shell-start";

void SplashScreen.preventAutoHideAsync();

/** The shell's home route; a product screen may not take this name. */
const HOME = "__home";

const Stack = createNativeStackNavigator<Record<string, undefined>>();

/** The navigator, once the product packages have registered. */
function Navigation(): ReactElement {
  const { messages, locale, registered } = useShellStart();
  const dark = useColorScheme() === "dark";
  const [background, foreground, accent, border] = useThemeColor([
    "background",
    "foreground",
    "accent",
    "border",
  ]);
  const base = dark ? DarkTheme : DefaultTheme;
  if (registered === undefined)
    return (
      <View
        accessibilityLabel={messages.loading}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: background,
        }}
      >
        <ActivityIndicator />
      </View>
    );
  return (
    <NavigationContainer
      onReady={() => void SplashScreen.hideAsync()}
      theme={{
        ...base,
        colors: {
          ...base.colors,
          background,
          card: background,
          text: foreground,
          primary: accent,
          border,
        },
      }}
    >
      {/* oxlint-disable-next-line react/style-prop-object -- expo-status-bar's `style` is a mode name, not a style object */}
      <StatusBar style="auto" />
      <Stack.Navigator>
        <Stack.Screen name={HOME} options={{ title: messages.home }}>
          {({ navigation }) => (
            <HomeScreen
              screens={registered.screens}
              problems={registered.problems}
              messages={messages}
              locale={locale}
              onOpen={(name) => navigation.navigate(name)}
            />
          )}
        </Stack.Screen>
        {registered.screens.map((screen) => (
          <Stack.Screen
            key={screen.name}
            name={screen.name}
            component={screen.component as ComponentType}
            options={{ title: titleOf(screen.title, locale) }}
          />
        ))}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

/** The app's root: gesture handling, then the HeroUI provider, then the navigator. */
export function App(): ReactElement {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <HeroUINativeProvider>
        <Navigation />
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}
