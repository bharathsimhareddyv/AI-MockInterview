import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Button, Card, Field, Notice, Page, Pill, SectionTitle, Title, commonStyles } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import {
  addCustomTechnology,
  getTechnologies,
  normalizeUser,
  saveTechnologies,
  type TechnologyLevel,
  type TechnologyOption,
  type UserTechnology,
  uploadProfilePhoto,
} from "@/lib/api";
import { colors, fonts } from "@/theme";

const levels: TechnologyLevel[] = ["beginner", "intermediate", "advanced"];
const categories: TechnologyOption["category"][] = ["programming", "database", "soft-skill", "aptitude", "other"];

export default function ProfileScreen() {
  const { user, token, updateUser, signOut } = useAuth();
  const [catalogue, setCatalogue] = useState<TechnologyOption[]>([]);
  const [level, setLevel] = useState<TechnologyLevel>("beginner");
  const [goal, setGoal] = useState("");
  const [customName, setCustomName] = useState("");
  const [category, setCategory] = useState<TechnologyOption["category"]>("programming");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setCatalogue((await getTechnologies(token)).technologies);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load topic catalogue.");
    }
  }, [token]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function save(next: UserTechnology[]) {
    if (!token) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await saveTechnologies(token, next);
      updateUser(normalizeUser({ ...result.user, id: result.user.id || result.user._id || user!.id }));
      setMessage("Your topics and skill levels are saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function addTopic(option: TechnologyOption) {
    if (!user || user.technologies.some((item) => item.techId === option._id)) return;
    await save([
      ...user.technologies,
      { techId: option._id, name: option.name, selfLevel: level, goal: goal.trim() || undefined, addedAt: new Date().toISOString() },
    ]);
    setGoal("");
  }

  async function addCustom() {
    if (!token || customName.trim().length < 2) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await addCustomTechnology(token, {
        name: customName.trim(),
        category,
        selfLevel: level,
        goal: goal.trim() || undefined,
      });
      updateUser({ ...user!, technologies: result.technologies });
      setCustomName("");
      setGoal("");
      setMessage("Custom topic added to your profile.");
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : "Could not add that topic.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await signOut();
      router.replace("/(auth)/login");
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Could not sign out.");
    }
  }

  async function changePhoto() {
    if (!token) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Allow photo-library access to choose a profile picture.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return;
    setPhotoBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await uploadProfilePhoto(token, asset.uri, asset.mimeType ?? "image/jpeg");
      updateUser({ ...user!, avatarUrl: result.asset.url });
      setMessage("Profile photo updated.");
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : "Could not update your photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  const topics = user?.technologies ?? [];
  const available = catalogue.filter((option) => !topics.some((item) => item.techId === option._id));

  return (
    <Page>
      <Title eyebrow="Your account" subtitle="Personalize what you want to practice and how you want to grow.">
        Profile & topics
      </Title>
      <Card>
        <View style={commonStyles.row}>
          {user?.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={{ width: 54, height: 54, borderRadius: 20 }} />
          ) : (
            <View style={{ width: 54, height: 54, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 21, fontFamily: fonts.headingHeavy, color: colors.copper }}>{user?.name?.[0]?.toUpperCase() ?? "S"}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontFamily: fonts.heading }}>{user?.name}</Text>
            <Text style={commonStyles.muted}>{user?.email}</Text>
          </View>
        </View>
        <Button title={photoBusy ? "Uploading photo…" : "Change profile photo"} variant="secondary" onPress={() => void changePhoto()} loading={photoBusy} />
        <Button title="Sign out" variant="secondary" onPress={() => void logout()} />
      </Card>

      <SectionTitle>Practice topics</SectionTitle>
      {topics.length ? topics.map((topic) => (
        <Card key={topic.techId}>
          <View style={commonStyles.spread}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: fonts.heading }}>{topic.name}</Text>
              <Text style={{ color: colors.gold, fontSize: 12, textTransform: "capitalize", marginTop: 4 }}>
                {topic.selfLevel}{topic.goal ? `  ·  ${topic.goal}` : ""}
              </Text>
            </View>
            <Pressable onPress={() => void save(topics.filter((item) => item.techId !== topic.techId))} disabled={busy}>
              <Text style={{ color: colors.red, fontSize: 12, fontFamily: fonts.heading }}>Remove</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            {levels.map((item) => <Pill key={item} label={item} selected={topic.selfLevel === item} onPress={() => void save(topics.map((current) => current.techId === topic.techId ? { ...current, selfLevel: item } : current))} />)}
          </View>
        </Card>
      )) : <Card><Text style={commonStyles.muted}>Add at least one topic to personalize your interview plan.</Text></Card>}

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.heading }}>Add a topic</Text>
        {available.length ? available.slice(0, 30).map((option) => (
          <Pressable key={option._id} onPress={() => void addTopic(option)} disabled={busy} style={commonStyles.spread}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: fonts.bodyMedium }}>{option.name}</Text>
              <Text style={commonStyles.muted}>{option.category}</Text>
            </View>
            <Text style={{ color: colors.green, fontFamily: fonts.heading }}>Add +</Text>
          </Pressable>
        )) : <Text style={commonStyles.muted}>No more approved topics are available.</Text>}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {levels.map((item) => <Pill key={item} label={item} selected={level === item} onPress={() => setLevel(item)} />)}
        </View>
        <Field label="Optional practice goal" value={goal} onChangeText={setGoal} placeholder="e.g. Prepare for frontend interviews" />
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.heading }}>Add a custom topic</Text>
        <Field label="Topic name" value={customName} onChangeText={setCustomName} placeholder="e.g. Spring Boot" />
        <Text style={{ color: colors.muted, fontSize: 12, fontFamily: fonts.bodySemibold }}>CATEGORY</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {categories.map((item) => <Pill key={item} label={item.replace("-", " ")} selected={category === item} onPress={() => setCategory(item)} />)}
        </View>
        <Button title="Add custom topic" onPress={() => void addCustom()} disabled={customName.trim().length < 2 || busy} loading={busy} />
      </Card>
      {message ? <Notice tone="success">{message}</Notice> : null}
      {error ? <Notice>{error}</Notice> : null}
      {busy ? <ActivityIndicator color={colors.copper} /> : null}
    </Page>
  );
}
