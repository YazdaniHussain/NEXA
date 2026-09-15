import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const STORAGE_KEY = "nexa_goals_v1";

type GoalStatus = "Active" | "Completed" | "Paused";

type GoalTask = {
  id: string;
  title: string;
  completed: boolean;
};

type Milestone = {
  id: string;
  title: string;
  completed: boolean;
  tasks: GoalTask[];
};

type Goal = {
  id: string;
  title: string;
  why: string;
  category: string;
  emoji: string;
  targetDate: string;
  status: GoalStatus;
  milestones: Milestone[];
  createdAt: string;
};

const CATEGORIES = [
  { name: "Personal", emoji: "🌱" },
  { name: "Career", emoji: "💼" },
  { name: "Academics", emoji: "📚" },
  { name: "Health", emoji: "💪" },
  { name: "Finance", emoji: "💰" },
  { name: "Creativity", emoji: "🎨" },
  { name: "Knowledge", emoji: "🧠" },
  { name: "Life", emoji: "✨" },
];

const EMOJIS = ["🎯", "🌱", "🚀", "📚", "💪", "💼", "💰", "🧠", "🎨", "✈️"];

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const emptyGoalForm = {
  title: "",
  why: "",
  category: "Personal",
  emoji: "🎯",
  targetDate: "",
};

const getProgress = (goal: Goal) => {
  const milestones = goal.milestones ?? [];
  const tasks = milestones.flatMap((milestone) => milestone.tasks ?? []);

  if (tasks.length > 0) {
    return Math.round(
      (tasks.filter((task) => task.completed).length / tasks.length) * 100,
    );
  }

  if (milestones.length > 0) {
    return Math.round(
      (milestones.filter((milestone) => milestone.completed).length /
        milestones.length) *
        100,
    );
  }

  return goal.status === "Completed" ? 100 : 0;
};

const getMilestoneProgress = (milestone: Milestone) => {
  const tasks = milestone.tasks ?? [];

  if (tasks.length === 0) {
    return milestone.completed ? 100 : 0;
  }

  return Math.round(
    (tasks.filter((task) => task.completed).length / tasks.length) * 100,
  );
};

const getRemainingDays = (targetDate: string) => {
  if (!targetDate) return null;

  const target = new Date(`${targetDate}T23:59:59`);
  if (Number.isNaN(target.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const targetOnly = new Date(target);
  targetOnly.setHours(0, 0, 0, 0);

  return Math.ceil(
    (targetOnly.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
};

export default function GoalsScreen() {
  const router = useRouter();

  const [goals, setGoals] = useState<Goal[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [showGoal, setShowGoal] = useState(false);

  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);

  const [form, setForm] = useState(emptyGoalForm);
  const [newMilestone, setNewMilestone] = useState("");
  const [newTask, setNewTask] = useState("");

  useEffect(() => {
    loadGoals();
  }, []);

  const loadGoals = async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);

      if (raw) {
        const parsed = JSON.parse(raw);

        if (Array.isArray(parsed)) {
          setGoals(
            parsed.map((goal) => ({
              ...goal,
              milestones: Array.isArray(goal.milestones)
                ? goal.milestones.map((milestone: Milestone) => ({
                    ...milestone,
                    tasks: Array.isArray(milestone.tasks)
                      ? milestone.tasks
                      : [],
                  }))
                : [],
            })),
          );
        }
      }
    } catch (error) {
      console.log("Could not load goals:", error);
    } finally {
      setLoaded(true);
    }
  };

  const saveGoals = async (updated: Goal[]) => {
    try {
      setGoals(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (error) {
      console.log("Could not save goals:", error);
    }
  };

  const activeGoals = useMemo(
    () => goals.filter((goal) => goal.status === "Active"),
    [goals],
  );

  const completedGoals = useMemo(
    () => goals.filter((goal) => goal.status === "Completed"),
    [goals],
  );

  const overallProgress = useMemo(() => {
    if (!goals.length) return 0;
    return Math.round(
      goals.reduce((sum, goal) => sum + getProgress(goal), 0) / goals.length,
    );
  }, [goals]);

  const selectedGoal = useMemo(
    () => goals.find((goal) => goal.id === selectedGoalId) ?? null,
    [goals, selectedGoalId],
  );

  const createGoal = async () => {
    const title = form.title.trim();

    if (!title) {
      Alert.alert("Give your goal a name", "Your goal needs a title first.");
      return;
    }

    const newGoal: Goal = {
      id: makeId(),
      title,
      why: form.why.trim(),
      category: form.category,
      emoji: form.emoji,
      targetDate: form.targetDate.trim(),
      status: "Active",
      milestones: [],
      createdAt: new Date().toISOString(),
    };

    await saveGoals([newGoal, ...goals]);

    setForm(emptyGoalForm);
    setShowCreate(false);
    setSelectedGoalId(newGoal.id);
    setShowGoal(true);
  };

  const updateGoal = async (updatedGoal: Goal) => {
    await saveGoals(
      goals.map((goal) => (goal.id === updatedGoal.id ? updatedGoal : goal)),
    );
  };

  const changeStatus = async (status: GoalStatus) => {
    if (!selectedGoal) return;

    await updateGoal({
      ...selectedGoal,
      status,
    });
  };

  const deleteGoal = () => {
    if (!selectedGoal) return;

    Alert.alert(
      "Delete this goal?",
      "The goal, milestones, and tasks inside it will be removed.",
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await saveGoals(
              goals.filter((goal) => goal.id !== selectedGoal.id),
            );
            setShowGoal(false);
            setSelectedGoalId(null);
          },
        },
      ],
    );
  };

  const addMilestone = async () => {
    if (!selectedGoal || !newMilestone.trim()) return;

    const milestone: Milestone = {
      id: makeId(),
      title: newMilestone.trim(),
      completed: false,
      tasks: [],
    };

    await updateGoal({
      ...selectedGoal,
      milestones: [...selectedGoal.milestones, milestone],
    });

    setNewMilestone("");
  };

  const toggleMilestone = async (milestoneId: string) => {
    if (!selectedGoal) return;

    const updatedMilestones = selectedGoal.milestones.map((milestone) =>
      milestone.id === milestoneId
        ? {
            ...milestone,
            completed: !milestone.completed,
          }
        : milestone,
    );

    await updateGoal({
      ...selectedGoal,
      milestones: updatedMilestones,
    });
  };

  const deleteMilestone = async (milestoneId: string) => {
    if (!selectedGoal) return;

    await updateGoal({
      ...selectedGoal,
      milestones: selectedGoal.milestones.filter(
        (milestone) => milestone.id !== milestoneId,
      ),
    });
  };

  const addTask = async (milestoneId: string) => {
    if (!selectedGoal || !newTask.trim()) return;

    const task: GoalTask = {
      id: makeId(),
      title: newTask.trim(),
      completed: false,
    };

    const updatedMilestones = selectedGoal.milestones.map((milestone) =>
      milestone.id === milestoneId
        ? {
            ...milestone,
            tasks: [...milestone.tasks, task],
          }
        : milestone,
    );

    await updateGoal({
      ...selectedGoal,
      milestones: updatedMilestones,
    });

    setNewTask("");
  };

  const toggleTask = async (milestoneId: string, taskId: string) => {
    if (!selectedGoal) return;

    const updatedMilestones = selectedGoal.milestones.map((milestone) => {
      if (milestone.id !== milestoneId) return milestone;

      const updatedTasks = milestone.tasks.map((task) =>
        task.id === taskId ? { ...task, completed: !task.completed } : task,
      );

      const allTasksComplete =
        updatedTasks.length > 0 && updatedTasks.every((task) => task.completed);

      return {
        ...milestone,
        tasks: updatedTasks,
        completed: allTasksComplete,
      };
    });

    await updateGoal({
      ...selectedGoal,
      milestones: updatedMilestones,
    });
  };

  const deleteTask = async (milestoneId: string, taskId: string) => {
    if (!selectedGoal) return;

    const updatedMilestones = selectedGoal.milestones.map((milestone) =>
      milestone.id === milestoneId
        ? {
            ...milestone,
            tasks: milestone.tasks.filter((task) => task.id !== taskId),
          }
        : milestone,
    );

    await updateGoal({
      ...selectedGoal,
      milestones: updatedMilestones,
    });
  };

  const openGoal = (goal: Goal) => {
    setSelectedGoalId(goal.id);
    setShowGoal(true);
  };

  if (!loaded) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.loading}>
          <Text style={styles.loadingEmoji}>🎯</Text>
          <Text style={styles.loadingText}>Opening your goals...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (showGoal && selectedGoal) {
    const progress = getProgress(selectedGoal);
    const remaining = getRemainingDays(selectedGoal.targetDate);

    return (
      <SafeAreaView style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.detailContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.detailTop}>
            <Pressable
              style={styles.backButton}
              onPress={() => setShowGoal(false)}
            >
              <Text style={styles.backText}>‹</Text>
            </Pressable>

            <Text style={styles.detailLabel}>GOAL JOURNEY</Text>

            <Pressable style={styles.moreButton} onPress={deleteGoal}>
              <Text style={styles.moreText}>•••</Text>
            </Pressable>
          </View>

          <View style={styles.hero}>
            <View style={styles.heroEmoji}>
              <Text style={styles.heroEmojiText}>{selectedGoal.emoji}</Text>
            </View>

            <Text style={styles.heroTitle}>{selectedGoal.title}</Text>

            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>
                {CATEGORIES.find(
                  (category) => category.name === selectedGoal.category,
                )?.emoji ?? "✨"}{" "}
                {selectedGoal.category}
              </Text>
            </View>

            {!!selectedGoal.why && (
              <View style={styles.whyBox}>
                <Text style={styles.whyLabel}>WHY THIS MATTERS</Text>
                <Text style={styles.whyText}>{selectedGoal.why}</Text>
              </View>
            )}
          </View>

          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <View>
                <Text style={styles.cardLabel}>JOURNEY PROGRESS</Text>
                <Text style={styles.progressNumber}>{progress}%</Text>
              </View>

              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>
                  {selectedGoal.status}
                </Text>
              </View>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.max(0, Math.min(100, progress))}%` },
                ]}
              />
            </View>

            <View style={styles.progressFooter}>
              <Text style={styles.muted}>
                {selectedGoal.milestones.length} milestone
                {selectedGoal.milestones.length === 1 ? "" : "s"}
              </Text>

              {remaining !== null && (
                <Text style={styles.muted}>
                  {remaining < 0
                    ? `${Math.abs(remaining)} days overdue`
                    : remaining === 0
                      ? "Due today"
                      : `${remaining} days left`}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.statusRow}>
            {(["Active", "Paused", "Completed"] as GoalStatus[]).map(
              (status) => (
                <Pressable
                  key={status}
                  style={[
                    styles.statusButton,
                    selectedGoal.status === status &&
                      styles.statusButtonSelected,
                  ]}
                  onPress={() => changeStatus(status)}
                >
                  <Text
                    style={[
                      styles.statusButtonText,
                      selectedGoal.status === status &&
                        styles.statusButtonTextSelected,
                    ]}
                  >
                    {status}
                  </Text>
                </Pressable>
              ),
            )}
          </View>

          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Milestones</Text>
              <Text style={styles.sectionSubtitle}>
                Break the big goal into meaningful steps.
              </Text>
            </View>
          </View>

          <View style={styles.addRow}>
            <TextInput
              value={newMilestone}
              onChangeText={setNewMilestone}
              placeholder="Add a milestone..."
              placeholderTextColor="#9A958B"
              style={styles.addInput}
              onSubmitEditing={addMilestone}
              returnKeyType="done"
            />
            <Pressable style={styles.addButton} onPress={addMilestone}>
              <Text style={styles.addButtonText}>+</Text>
            </Pressable>
          </View>

          {selectedGoal.milestones.length === 0 ? (
            <View style={styles.emptyMilestone}>
              <Text style={styles.emptyEmoji}>🧭</Text>
              <Text style={styles.emptyTitle}>Your journey starts here.</Text>
              <Text style={styles.emptyText}>
                Add your first milestone. NEXA will build the progress from what
                you actually accomplish.
              </Text>
            </View>
          ) : (
            selectedGoal.milestones.map((milestone, index) => (
              <View key={milestone.id} style={styles.milestoneCard}>
                <View style={styles.milestoneTop}>
                  <Pressable
                    style={[
                      styles.checkCircle,
                      milestone.completed && styles.checkCircleDone,
                    ]}
                    onPress={() => toggleMilestone(milestone.id)}
                  >
                    <Text style={styles.checkText}>
                      {milestone.completed ? "✓" : ""}
                    </Text>
                  </Pressable>

                  <View style={styles.milestoneTitleWrap}>
                    <Text style={styles.milestoneNumber}>
                      MILESTONE {index + 1}
                    </Text>
                    <Text
                      style={[
                        styles.milestoneTitle,
                        milestone.completed && styles.completedText,
                      ]}
                    >
                      {milestone.title}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => deleteMilestone(milestone.id)}
                    hitSlop={10}
                  >
                    <Text style={styles.deleteText}>×</Text>
                  </Pressable>
                </View>

                <View style={styles.taskDivider} />

                <View style={styles.milestoneProgressRow}>
                  <View style={styles.milestoneProgressInfo}>
                    <Text style={styles.milestoneProgressLabel}>
                      {milestone.tasks.length > 0
                        ? `${milestone.tasks.filter((task) => task.completed).length}/${milestone.tasks.length} tasks`
                        : milestone.completed
                          ? "Completed"
                          : "No tasks yet"}
                    </Text>
                    <View style={styles.milestoneProgressTrack}>
                      <View
                        style={[
                          styles.milestoneProgressFill,
                          { width: `${getMilestoneProgress(milestone)}%` },
                        ]}
                      />
                    </View>
                  </View>
                  <Text style={styles.milestoneProgressPercent}>
                    {getMilestoneProgress(milestone)}%
                  </Text>
                </View>

                {milestone.tasks.map((task) => (
                  <View key={task.id} style={styles.taskRow}>
                    <Pressable
                      style={[
                        styles.taskCheck,
                        task.completed && styles.taskCheckDone,
                      ]}
                      onPress={() => toggleTask(milestone.id, task.id)}
                    >
                      <Text style={styles.taskCheckText}>
                        {task.completed ? "✓" : ""}
                      </Text>
                    </Pressable>

                    <Text
                      style={[
                        styles.taskText,
                        task.completed && styles.completedText,
                      ]}
                    >
                      {task.title}
                    </Text>

                    <Pressable
                      onPress={() => deleteTask(milestone.id, task.id)}
                      hitSlop={10}
                    >
                      <Text style={styles.taskDelete}>×</Text>
                    </Pressable>
                  </View>
                ))}

                <View style={styles.taskAddRow}>
                  <TextInput
                    value={newTask}
                    onChangeText={setNewTask}
                    placeholder="Add a task to this milestone..."
                    placeholderTextColor="#AAA59B"
                    style={styles.taskInput}
                    onSubmitEditing={() => addTask(milestone.id)}
                    returnKeyType="done"
                  />
                  <Pressable
                    style={styles.smallPlus}
                    onPress={() => addTask(milestone.id)}
                  >
                    <Text style={styles.smallPlusText}>+</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}

          <View style={styles.bottomQuote}>
            <Text style={styles.quoteText}>
              “A goal becomes real when your daily actions begin pointing toward
              it.”
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>

          <View style={styles.brandWrap}>
            <Text style={styles.brand}>NEXA</Text>
            <Text style={styles.pageLabel}>GOALS</Text>
          </View>

          <Pressable
            style={styles.createCircle}
            onPress={() => setShowCreate(true)}
          >
            <Text style={styles.createCircleText}>+</Text>
          </Pressable>
        </View>

        <View style={styles.heading}>
          <Text style={styles.title}>What are you becoming?</Text>
          <Text style={styles.subtitle}>
            Turn the things that matter into a journey you can actually see.
          </Text>
        </View>

        <View style={styles.overviewCard}>
          <View style={styles.overviewLeft}>
            <Text style={styles.cardLabel}>YOUR GOAL JOURNEY</Text>
            <Text style={styles.overviewTitle}>
              {goals.length === 0
                ? "Your next chapter starts here."
                : `${activeGoals.length} active goal${
                    activeGoals.length === 1 ? "" : "s"
                  }`}
            </Text>
            <Text style={styles.overviewSub}>
              {completedGoals.length} completed • {overallProgress}% overall
              progress
            </Text>
          </View>

          <View style={styles.overviewCircle}>
            <Text style={styles.overviewPercent}>{overallProgress}%</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Active goals</Text>
            <Text style={styles.sectionSubtitle}>
              The things currently pulling you forward.
            </Text>
          </View>

          <Pressable onPress={() => setShowCreate(true)}>
            <Text style={styles.addLink}>+ New</Text>
          </Pressable>
        </View>

        {activeGoals.length === 0 ? (
          <Pressable
            style={styles.emptyGoalCard}
            onPress={() => setShowCreate(true)}
          >
            <View style={styles.emptyGoalIcon}>
              <Text style={styles.emptyGoalIconText}>🎯</Text>
            </View>
            <View style={styles.emptyGoalTextWrap}>
              <Text style={styles.emptyGoalTitle}>Create your first goal</Text>
              <Text style={styles.emptyGoalText}>
                Start with something that genuinely matters to you.
              </Text>
            </View>
            <Text style={styles.emptyArrow}>›</Text>
          </Pressable>
        ) : (
          activeGoals.map((goal) => {
            const progress = getProgress(goal);
            const remaining = getRemainingDays(goal.targetDate);

            return (
              <Pressable
                key={goal.id}
                style={styles.goalCard}
                onPress={() => openGoal(goal)}
              >
                <View style={styles.goalTop}>
                  <View style={styles.goalEmoji}>
                    <Text style={styles.goalEmojiText}>{goal.emoji}</Text>
                  </View>

                  <View style={styles.goalMain}>
                    <Text style={styles.goalCategory}>
                      {CATEGORIES.find(
                        (category) => category.name === goal.category,
                      )?.emoji ?? "✨"}{" "}
                      {goal.category}
                    </Text>

                    <Text style={styles.goalTitle}>{goal.title}</Text>

                    {goal.why ? (
                      <Text style={styles.goalWhy} numberOfLines={2}>
                        {goal.why}
                      </Text>
                    ) : null}
                  </View>

                  <Text style={styles.goalArrow}>›</Text>
                </View>

                <View style={styles.goalProgressRow}>
                  <View style={styles.goalProgressTrack}>
                    <View
                      style={[
                        styles.goalProgressFill,
                        { width: `${progress}%` },
                      ]}
                    />
                  </View>

                  <Text style={styles.goalProgressText}>{progress}%</Text>
                </View>

                <View style={styles.goalFooter}>
                  <Text style={styles.goalFooterText}>
                    {goal.milestones.length} milestone
                    {goal.milestones.length === 1 ? "" : "s"}
                  </Text>

                  {remaining !== null && (
                    <Text
                      style={[
                        styles.goalFooterText,
                        remaining < 0 && styles.overdueText,
                      ]}
                    >
                      {remaining < 0
                        ? `${Math.abs(remaining)}d overdue`
                        : remaining === 0
                          ? "Due today"
                          : `${remaining}d left`}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })
        )}

        {completedGoals.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Completed</Text>
                <Text style={styles.sectionSubtitle}>
                  Proof of what you have already done.
                </Text>
              </View>
            </View>

            {completedGoals.map((goal) => (
              <Pressable
                key={goal.id}
                style={styles.completedGoalCard}
                onPress={() => openGoal(goal)}
              >
                <Text style={styles.completedEmoji}>{goal.emoji}</Text>
                <View style={styles.completedMain}>
                  <Text style={styles.completedGoalTitle}>{goal.title}</Text>
                  <Text style={styles.completedGoalMeta}>
                    100% complete • {goal.category}
                  </Text>
                </View>
                <Text style={styles.completedCheck}>✓</Text>
              </Pressable>
            ))}
          </>
        )}

        <View style={styles.philosophyCard}>
          <Text style={styles.philosophyEmoji}>🧭</Text>
          <Text style={styles.philosophyTitle}>You decide what matters.</Text>
          <Text style={styles.philosophyText}>
            NEXA records the journey — your milestones, your actions, and the
            progress you create.
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={showCreate}
        animationType="slide"
        transparent
        onRequestClose={() => setShowCreate(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalLabel}>NEW GOAL</Text>
                <Text style={styles.modalTitle}>
                  What are you working toward?
                </Text>
              </View>

              <Pressable onPress={() => setShowCreate(false)}>
                <Text style={styles.modalClose}>×</Text>
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalContent}
            >
              <Text style={styles.inputLabel}>GOAL</Text>
              <TextInput
                value={form.title}
                onChangeText={(title) => setForm({ ...form, title })}
                placeholder="e.g. Build my portfolio"
                placeholderTextColor="#9A958B"
                style={styles.textInput}
              />

              <Text style={styles.inputLabel}>WHY DOES IT MATTER?</Text>
              <TextInput
                value={form.why}
                onChangeText={(why) => setForm({ ...form, why })}
                placeholder="Write the reason behind this goal..."
                placeholderTextColor="#9A958B"
                style={[styles.textInput, styles.textArea]}
                multiline
              />

              <Text style={styles.inputLabel}>CATEGORY</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.choiceRow}
              >
                {CATEGORIES.map((category) => (
                  <Pressable
                    key={category.name}
                    style={[
                      styles.choicePill,
                      form.category === category.name &&
                        styles.choicePillSelected,
                    ]}
                    onPress={() =>
                      setForm({ ...form, category: category.name })
                    }
                  >
                    <Text style={styles.choiceEmoji}>{category.emoji}</Text>
                    <Text
                      style={[
                        styles.choiceText,
                        form.category === category.name &&
                          styles.choiceTextSelected,
                      ]}
                    >
                      {category.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={styles.inputLabel}>SYMBOL</Text>
              <View style={styles.emojiGrid}>
                {EMOJIS.map((emoji) => (
                  <Pressable
                    key={emoji}
                    style={[
                      styles.emojiChoice,
                      form.emoji === emoji && styles.emojiChoiceSelected,
                    ]}
                    onPress={() => setForm({ ...form, emoji })}
                  >
                    <Text style={styles.emojiChoiceText}>{emoji}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>TARGET DATE (OPTIONAL)</Text>
              <TextInput
                value={form.targetDate}
                onChangeText={(targetDate) => setForm({ ...form, targetDate })}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#9A958B"
                style={styles.textInput}
                autoCapitalize="none"
              />

              <Pressable style={styles.createGoalButton} onPress={createGoal}>
                <Text style={styles.createGoalButtonText}>
                  Create this journey →
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F7F4ED",
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 50,
  },

  detailContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 60,
  },

  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingEmoji: {
    fontSize: 42,
    marginBottom: 12,
  },

  loadingText: {
    fontSize: 16,
    color: "#686257",
  },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  detailTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#ECE7DD",
    alignItems: "center",
    justifyContent: "center",
  },

  backText: {
    fontSize: 32,
    lineHeight: 34,
    color: "#37332D",
    marginTop: -2,
  },

  brandWrap: {
    alignItems: "center",
  },

  brand: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 4,
    color: "#34302A",
  },

  pageLabel: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
    color: "#8D8679",
    marginTop: 3,
  },

  createCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#30302D",
    alignItems: "center",
    justifyContent: "center",
  },

  createCircleText: {
    color: "#FFFDF8",
    fontSize: 27,
    lineHeight: 28,
    fontWeight: "300",
  },

  moreButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#ECE7DD",
    alignItems: "center",
    justifyContent: "center",
  },

  moreText: {
    color: "#615B50",
    fontSize: 15,
    letterSpacing: 2,
  },

  heading: {
    marginTop: 30,
    marginBottom: 24,
  },

  title: {
    fontSize: 31,
    lineHeight: 37,
    fontWeight: "800",
    color: "#2F2C27",
    letterSpacing: -0.8,
  },

  subtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: "#777064",
    maxWidth: 350,
  },

  overviewCard: {
    backgroundColor: "#E7E0D2",
    borderRadius: 26,
    padding: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 30,
    borderWidth: 1,
    borderColor: "#DCD3C3",
  },

  overviewLeft: {
    flex: 1,
    paddingRight: 12,
  },

  cardLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.7,
    color: "#81796B",
  },

  overviewTitle: {
    marginTop: 8,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "800",
    color: "#35312B",
  },

  overviewSub: {
    marginTop: 7,
    fontSize: 12,
    color: "#7D7568",
  },

  overviewCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 7,
    borderColor: "#5B6650",
    alignItems: "center",
    justifyContent: "center",
  },

  overviewPercent: {
    fontSize: 16,
    fontWeight: "800",
    color: "#3F4938",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: 13,
  },

  sectionTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#34302A",
  },

  sectionSubtitle: {
    marginTop: 4,
    fontSize: 12,
    color: "#898174",
  },

  addLink: {
    fontSize: 13,
    fontWeight: "800",
    color: "#4F6047",
    paddingBottom: 2,
  },

  goalCard: {
    backgroundColor: "#FFFDF8",
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E9E3D8",
    shadowColor: "#4A4338",
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },

  goalTop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  goalEmoji: {
    width: 50,
    height: 50,
    borderRadius: 17,
    backgroundColor: "#F0EBE1",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  goalEmojiText: {
    fontSize: 25,
  },

  goalMain: {
    flex: 1,
  },

  goalCategory: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: "#8A8275",
    textTransform: "uppercase",
  },

  goalTitle: {
    marginTop: 4,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "800",
    color: "#34302A",
  },

  goalWhy: {
    marginTop: 5,
    fontSize: 12,
    lineHeight: 17,
    color: "#80786C",
  },

  goalArrow: {
    fontSize: 28,
    color: "#AAA295",
    paddingLeft: 8,
    marginTop: 8,
  },

  goalProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 17,
  },

  goalProgressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#ECE7DD",
    overflow: "hidden",
  },

  goalProgressFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: "#66755A",
  },

  goalProgressText: {
    width: 42,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "800",
    color: "#59664F",
  },

  goalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },

  goalFooterText: {
    fontSize: 11,
    color: "#969083",
  },

  overdueText: {
    color: "#B86E5C",
    fontWeight: "700",
  },

  emptyGoalCard: {
    backgroundColor: "#FFFDF8",
    borderRadius: 24,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#CEC6B7",
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 28,
  },

  emptyGoalIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: "#EFE9DC",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  emptyGoalIconText: {
    fontSize: 26,
  },

  emptyGoalTextWrap: {
    flex: 1,
  },

  emptyGoalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#3C3831",
  },

  emptyGoalText: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 17,
    color: "#8A8276",
  },

  emptyArrow: {
    fontSize: 28,
    color: "#AAA294",
    marginLeft: 8,
  },

  completedGoalCard: {
    backgroundColor: "#EEEAE1",
    borderRadius: 19,
    padding: 15,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    opacity: 0.85,
  },

  completedEmoji: {
    fontSize: 24,
    marginRight: 13,
  },

  completedMain: {
    flex: 1,
  },

  completedGoalTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#565047",
    textDecorationLine: "line-through",
  },

  completedGoalMeta: {
    marginTop: 3,
    fontSize: 11,
    color: "#918A7E",
  },

  completedCheck: {
    fontSize: 20,
    fontWeight: "800",
    color: "#66755A",
  },

  philosophyCard: {
    marginTop: 18,
    padding: 24,
    borderRadius: 25,
    backgroundColor: "#DDE3D5",
    alignItems: "center",
  },

  philosophyEmoji: {
    fontSize: 27,
  },

  philosophyTitle: {
    marginTop: 10,
    fontSize: 18,
    fontWeight: "800",
    color: "#3C4636",
  },

  philosophyText: {
    marginTop: 6,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    color: "#687160",
  },

  /* Detail */

  detailLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    color: "#827A6D",
  },

  hero: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 25,
  },

  heroEmoji: {
    width: 82,
    height: 82,
    borderRadius: 28,
    backgroundColor: "#EAE3D5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  heroEmojiText: {
    fontSize: 40,
  },

  heroTitle: {
    textAlign: "center",
    fontSize: 29,
    lineHeight: 35,
    fontWeight: "800",
    color: "#302D28",
  },

  categoryPill: {
    marginTop: 11,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#E8E3D8",
  },

  categoryPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#70695D",
  },

  whyBox: {
    width: "100%",
    marginTop: 20,
    padding: 17,
    borderRadius: 19,
    backgroundColor: "#FFFDF8",
    borderWidth: 1,
    borderColor: "#E8E1D5",
  },

  whyLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: "#8B8377",
  },

  whyText: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: "#625C52",
  },

  progressCard: {
    backgroundColor: "#FFFDF8",
    borderRadius: 24,
    padding: 19,
    borderWidth: 1,
    borderColor: "#E8E1D6",
  },

  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  progressNumber: {
    marginTop: 3,
    fontSize: 32,
    fontWeight: "900",
    color: "#3D4638",
  },

  statusBadge: {
    backgroundColor: "#E2E8DD",
    borderRadius: 15,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },

  statusBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#596650",
  },

  progressTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "#E9E5DC",
    overflow: "hidden",
    marginTop: 15,
  },

  progressFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: "#66755A",
  },

  progressFooter: {
    marginTop: 9,
    flexDirection: "row",
    justifyContent: "space-between",
  },

  muted: {
    fontSize: 11,
    color: "#999184",
  },

  statusRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 13,
    marginBottom: 27,
  },

  statusButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: "#ECE8DF",
    alignItems: "center",
  },

  statusButtonSelected: {
    backgroundColor: "#34322E",
  },

  statusButtonText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#7A7368",
  },

  statusButtonTextSelected: {
    color: "#FFFDF8",
  },

  addRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
  },

  addInput: {
    flex: 1,
    height: 48,
    backgroundColor: "#FFFDF8",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#E4DED2",
    paddingHorizontal: 15,
    fontSize: 13,
    color: "#39352F",
  },

  addButton: {
    width: 48,
    height: 48,
    borderRadius: 15,
    marginLeft: 8,
    backgroundColor: "#35342F",
    alignItems: "center",
    justifyContent: "center",
  },

  addButtonText: {
    color: "#FFFDF8",
    fontSize: 25,
    lineHeight: 26,
  },

  emptyMilestone: {
    padding: 26,
    borderRadius: 22,
    backgroundColor: "#ECE7DD",
    alignItems: "center",
  },

  emptyEmoji: {
    fontSize: 31,
  },

  emptyTitle: {
    marginTop: 10,
    fontSize: 17,
    fontWeight: "800",
    color: "#474139",
  },

  emptyText: {
    marginTop: 6,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: "#80786D",
  },

  milestoneCard: {
    backgroundColor: "#FFFDF8",
    borderRadius: 22,
    padding: 17,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: "#E7E0D4",
  },

  milestoneTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  checkCircle: {
    width: 29,
    height: 29,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: "#B8B0A2",
    alignItems: "center",
    justifyContent: "center",
  },

  checkCircleDone: {
    backgroundColor: "#66755A",
    borderColor: "#66755A",
  },

  checkText: {
    color: "#FFFDF8",
    fontSize: 16,
    fontWeight: "800",
  },

  milestoneTitleWrap: {
    flex: 1,
    paddingHorizontal: 11,
  },

  milestoneNumber: {
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.4,
    color: "#999083",
  },

  milestoneTitle: {
    marginTop: 3,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
    color: "#39352F",
  },

  completedText: {
    textDecorationLine: "line-through",
    opacity: 0.55,
  },

  deleteText: {
    fontSize: 24,
    color: "#AAA195",
    paddingHorizontal: 4,
  },

  milestoneProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  milestoneProgressInfo: {
    flex: 1,
  },
  milestoneProgressLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#8A8378",
    marginBottom: 5,
  },
  milestoneProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "#EAE5DC",
    overflow: "hidden",
  },
  milestoneProgressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: "#879878",
  },
  milestoneProgressPercent: {
    marginLeft: 10,
    fontSize: 11,
    fontWeight: "800",
    color: "#596650",
    minWidth: 34,
    textAlign: "right",
  },

  taskDivider: {
    height: 1,
    backgroundColor: "#EEE9E0",
    marginVertical: 13,
  },

  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 5,
  },

  taskCheck: {
    width: 21,
    height: 21,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: "#BDB5A8",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },

  taskCheckDone: {
    backgroundColor: "#788568",
    borderColor: "#788568",
  },

  taskCheckText: {
    color: "#FFFDF8",
    fontSize: 12,
    fontWeight: "800",
  },

  taskText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: "#5E574D",
  },

  taskDelete: {
    fontSize: 19,
    color: "#B0A79A",
    paddingLeft: 8,
  },

  taskAddRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
  },

  taskInput: {
    flex: 1,
    height: 39,
    borderRadius: 12,
    backgroundColor: "#F4F0E8",
    paddingHorizontal: 12,
    fontSize: 11,
    color: "#4B463F",
  },

  smallPlus: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: "#ECE7DD",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 7,
  },

  smallPlusText: {
    fontSize: 20,
    color: "#575047",
  },

  bottomQuote: {
    paddingTop: 20,
    paddingHorizontal: 15,
  },

  quoteText: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
    fontStyle: "italic",
    color: "#928A7D",
  },

  /* Modal */

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(30,28,24,0.35)",
    justifyContent: "flex-end",
  },

  modalSheet: {
    maxHeight: "92%",
    backgroundColor: "#F8F5EE",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 9,
  },

  modalHandle: {
    width: 42,
    height: 4,
    borderRadius: 3,
    backgroundColor: "#D0C8BA",
    alignSelf: "center",
    marginBottom: 16,
  },

  modalHeader: {
    paddingHorizontal: 21,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  modalLabel: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.8,
    color: "#8B8376",
  },

  modalTitle: {
    marginTop: 5,
    fontSize: 23,
    lineHeight: 29,
    fontWeight: "800",
    color: "#35312B",
    maxWidth: 310,
  },

  modalClose: {
    fontSize: 29,
    color: "#81796D",
    lineHeight: 30,
  },

  modalContent: {
    paddingHorizontal: 21,
    paddingTop: 23,
    paddingBottom: 35,
  },

  inputLabel: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.6,
    color: "#898174",
    marginTop: 15,
    marginBottom: 7,
  },

  textInput: {
    minHeight: 49,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#E0D9CD",
    backgroundColor: "#FFFDF8",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: "#3F3A33",
  },

  textArea: {
    minHeight: 92,
    textAlignVertical: "top",
  },

  choiceRow: {
    paddingVertical: 3,
    gap: 8,
  },

  choicePill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 17,
    backgroundColor: "#ECE7DD",
  },

  choicePillSelected: {
    backgroundColor: "#3A3934",
  },

  choiceEmoji: {
    fontSize: 14,
    marginRight: 5,
  },

  choiceText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#71695E",
  },

  choiceTextSelected: {
    color: "#FFFDF8",
  },

  emojiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  emojiChoice: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#ECE7DD",
    alignItems: "center",
    justifyContent: "center",
  },

  emojiChoiceSelected: {
    backgroundColor: "#DDE4D6",
    borderWidth: 2,
    borderColor: "#69765E",
  },

  emojiChoiceText: {
    fontSize: 23,
  },

  createGoalButton: {
    marginTop: 25,
    height: 55,
    borderRadius: 18,
    backgroundColor: "#35342F",
    alignItems: "center",
    justifyContent: "center",
  },

  createGoalButtonText: {
    color: "#FFFDF8",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
});
