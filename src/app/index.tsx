import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Image,
  // NativeModules,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";
import { NexaColors, useNexaTheme } from "../constants/NexaTheme";

type Habit = {
  id: number;
  name: string;
  emoji: string;
  category?: string;

  startDay?: number;
  endDay?: number;

  startDate?: string;
  endDate?: string;

  frequency?: string;
  repeatEvery?: number;
  weekdays?: (number | string)[];
};

type VisionImage = {
  id: string;
  uri: string;
  width: number;
  height: number;
};

const HABITS_STORAGE_KEY = "nexa_habits_v1";
const COMPLETIONS_STORAGE_KEY = "nexa_habit_completions_v1";
const VISION_STORAGE_KEY = "nexa_vision_reel_v1";
const PLANNER_START_DATE_KEY = "nexa_planner_start_date_v1";

const AFFIRMATIONS = [
  "I am growing in wisdom, clarity, and confidence each day.",
  "I am growing in wisdom, clarity, and confidence with every experience.",
  "I am growing in wisdom, clarity, and confidence with joyful purpose.",
  "I am growing in wisdom, clarity, and confidence through meaningful action.",
  "I am growing in wisdom, clarity, and confidence in beautiful ways.",
  "I am creating a life filled with purpose, joy, and abundance each day.",
  "I am creating a life filled with purpose, joy, and abundance with graceful intention.",
  "I am creating a life filled with purpose, joy, and abundance through inspired action.",
  "I am creating a life filled with purpose, joy, and abundance with a grateful heart.",
  "I am creating a life filled with purpose, joy, and abundance in beautiful ways.",
  "I am becoming stronger, wiser, healthier, and more vibrant each day.",
  "I am becoming stronger, wiser, healthier, and more vibrant with joyful energy.",
  "I am becoming stronger, wiser, healthier, and more vibrant through caring choices.",
  "I am becoming stronger, wiser, healthier, and more vibrant with steady dedication.",
  "I am becoming stronger, wiser, healthier, and more vibrant in every season.",
  "I am worthy of love, respect, success, and happiness every day.",
  "I am worthy of love, respect, success, and happiness with complete confidence.",
  "I am worthy of love, respect, success, and happiness through every chapter.",
  "I am worthy of love, respect, success, and happiness with an open heart.",
  "I am worthy of love, respect, success, and happiness in beautiful abundance.",
  "I am confident in my abilities, ideas, and potential each day.",
  "I am confident in my abilities, ideas, and potential with calm strength.",
  "I am confident in my abilities, ideas, and potential through meaningful action.",
  "I am confident in my abilities, ideas, and potential with joyful courage.",
  "I am confident in my abilities, ideas, and potential in every opportunity.",
  "I am attracting wonderful opportunities, connections, and experiences each day.",
  "I am attracting wonderful opportunities, connections, and experiences with positive energy.",
  "I am attracting wonderful opportunities, connections, and experiences through my authentic presence.",
  "I am attracting wonderful opportunities, connections, and experiences with an open heart.",
  "I am attracting wonderful opportunities, connections, and experiences in beautiful abundance.",
  "I am focused, disciplined, consistent, and purposeful each day.",
  "I am focused, disciplined, consistent, and purposeful with calm energy.",
  "I am focused, disciplined, consistent, and purposeful through clear action.",
  "I am focused, disciplined, consistent, and purposeful with joyful commitment.",
  "I am focused, disciplined, consistent, and purposeful in every goal.",
  "I am building valuable skills and meaningful knowledge each day.",
  "I am building valuable skills and meaningful knowledge with curious energy.",
  "I am building valuable skills and meaningful knowledge through joyful learning.",
  "I am building valuable skills and meaningful knowledge with steady dedication.",
  "I am building valuable skills and meaningful knowledge in powerful ways.",
  "I am becoming an excellent learner and thoughtful creator each day.",
  "I am becoming an excellent learner and thoughtful creator with curiosity.",
  "I am becoming an excellent learner and thoughtful creator through practice and reflection.",
  "I am becoming an excellent learner and thoughtful creator with inspired focus.",
  "I am becoming an excellent learner and thoughtful creator in beautiful ways.",
  "I am capable of turning ideas into valuable results each day.",
  "I am capable of turning ideas into valuable results with confidence.",
  "I am capable of turning ideas into valuable results through focused action.",
  "I am capable of turning ideas into valuable results with creative energy.",
  "I am capable of turning ideas into valuable results in meaningful ways.",
  "I am building a successful and fulfilling career each day.",
  "I am building a successful and fulfilling career with purpose.",
  "I am building a successful and fulfilling career through valuable skills.",
  "I am building a successful and fulfilling career with confident action.",
  "I am building a successful and fulfilling career in exciting ways.",
  "I am developing powerful habits that support my highest potential each day.",
  "I am developing powerful habits that support my highest potential with joyful consistency.",
  "I am developing powerful habits that support my highest potential through intentional choices.",
  "I am developing powerful habits that support my highest potential with steady energy.",
  "I am developing powerful habits that support my highest potential in beautiful ways.",
  "I am organized, prepared, and clear about my priorities each day.",
  "I am organized, prepared, and clear about my priorities with calm confidence.",
  "I am organized, prepared, and clear about my priorities through thoughtful planning.",
  "I am organized, prepared, and clear about my priorities with joyful focus.",
  "I am organized, prepared, and clear about my priorities in every area of life.",
  "I am using my time, energy, and attention with wisdom each day.",
  "I am using my time, energy, and attention with wisdom with purpose.",
  "I am using my time, energy, and attention with wisdom through mindful choices.",
  "I am using my time, energy, and attention with wisdom with focused intention.",
  "I am using my time, energy, and attention with wisdom in productive ways.",
  "I am creating momentum through consistent positive action each day.",
  "I am creating momentum through consistent positive action with confidence.",
  "I am creating momentum through consistent positive action through simple steps.",
  "I am creating momentum through consistent positive action with joyful energy.",
  "I am creating momentum through consistent positive action toward meaningful goals.",
  "I am surrounded by supportive, kind, and inspiring people each day.",
  "I am surrounded by supportive, kind, and inspiring people with gratitude.",
  "I am surrounded by supportive, kind, and inspiring people through meaningful connections.",
  "I am surrounded by supportive, kind, and inspiring people with an open heart.",
  "I am surrounded by supportive, kind, and inspiring people in beautiful ways.",
  "I am a source of kindness, warmth, and positive energy each day.",
  "I am a source of kindness, warmth, and positive energy with authenticity.",
  "I am a source of kindness, warmth, and positive energy through my actions.",
  "I am a source of kindness, warmth, and positive energy with joyful intention.",
  "I am a source of kindness, warmth, and positive energy wherever I go.",
  "I am communicating with confidence, clarity, empathy, and respect each day.",
  "I am communicating with confidence, clarity, empathy, and respect with calm presence.",
  "I am communicating with confidence, clarity, empathy, and respect through thoughtful words.",
  "I am communicating with confidence, clarity, empathy, and respect with an open heart.",
  "I am communicating with confidence, clarity, empathy, and respect in every conversation.",
  "I am creating beautiful relationships built on trust and appreciation each day.",
  "I am creating beautiful relationships built on trust and appreciation with gratitude.",
  "I am creating beautiful relationships built on trust and appreciation through genuine connection.",
  "I am creating beautiful relationships built on trust and appreciation with loving energy.",
  "I am creating beautiful relationships built on trust and appreciation in meaningful ways.",
  "I am peaceful, centered, grateful, and emotionally balanced each day.",
  "I am peaceful, centered, grateful, and emotionally balanced with gentle strength.",
  "I am peaceful, centered, grateful, and emotionally balanced through mindful moments.",
  "I am peaceful, centered, grateful, and emotionally balanced with loving awareness.",
  "I am peaceful, centered, grateful, and emotionally balanced in beautiful ways.",
  "I am choosing thoughts that support confidence, growth, and joy each day.",
  "I am choosing thoughts that support confidence, growth, and joy with intention.",
  "I am choosing thoughts that support confidence, growth, and joy through mindful awareness.",
  "I am choosing thoughts that support confidence, growth, and joy with positive energy.",
  "I am choosing thoughts that support confidence, growth, and joy in every moment.",
  "I am filled with gratitude for my life and my journey each day.",
  "I am filled with gratitude for my life and my journey with a joyful heart.",
  "I am filled with gratitude for my life and my journey through every experience.",
  "I am filled with gratitude for my life and my journey with deep appreciation.",
  "I am filled with gratitude for my life and my journey in beautiful ways.",
  "I am open to learning, growth, discovery, and possibility each day.",
  "I am open to learning, growth, discovery, and possibility with curiosity.",
  "I am open to learning, growth, discovery, and possibility through new experiences.",
  "I am open to learning, growth, discovery, and possibility with joyful energy.",
  "I am open to learning, growth, discovery, and possibility in exciting ways.",
  "I am creative, imaginative, expressive, and inspired each day.",
  "I am creative, imaginative, expressive, and inspired with joyful energy.",
  "I am creative, imaginative, expressive, and inspired through meaningful projects.",
  "I am creative, imaginative, expressive, and inspired with fresh ideas.",
  "I am creative, imaginative, expressive, and inspired in beautiful ways.",
  "I am turning my creativity into meaningful work and valuable ideas each day.",
  "I am turning my creativity into meaningful work and valuable ideas with confidence.",
  "I am turning my creativity into meaningful work and valuable ideas through inspired action.",
  "I am turning my creativity into meaningful work and valuable ideas with focused energy.",
  "I am turning my creativity into meaningful work and valuable ideas in powerful ways.",
  "I am taking excellent care of my body and mind each day.",
  "I am taking excellent care of my body and mind with love.",
  "I am taking excellent care of my body and mind through nourishing choices.",
  "I am taking excellent care of my body and mind with joyful awareness.",
  "I am taking excellent care of my body and mind in beautiful ways.",
  "I am energized by healthy movement, nourishing food, and restful moments each day.",
  "I am energized by healthy movement, nourishing food, and restful moments with gratitude.",
  "I am energized by healthy movement, nourishing food, and restful moments through caring routines.",
  "I am energized by healthy movement, nourishing food, and restful moments with vibrant energy.",
  "I am energized by healthy movement, nourishing food, and restful moments in joyful ways.",
  "I am building financial wisdom, stability, and abundance each day.",
  "I am building financial wisdom, stability, and abundance with confidence.",
  "I am building financial wisdom, stability, and abundance through thoughtful choices.",
  "I am building financial wisdom, stability, and abundance with valuable skills.",
  "I am building financial wisdom, stability, and abundance in powerful ways.",
  "I am becoming more financially capable, informed, and confident each day.",
  "I am becoming more financially capable, informed, and confident with curiosity.",
  "I am becoming more financially capable, informed, and confident through wise learning.",
  "I am becoming more financially capable, informed, and confident with purposeful action.",
  "I am becoming more financially capable, informed, and confident in beautiful ways.",
  "I am creating opportunities for prosperity through valuable contribution each day.",
  "I am creating opportunities for prosperity through valuable contribution with confidence.",
  "I am creating opportunities for prosperity through valuable contribution through meaningful work.",
  "I am creating opportunities for prosperity through valuable contribution with creative energy.",
  "I am creating opportunities for prosperity through valuable contribution in exciting ways.",
  "I am courageous, resilient, adaptable, and resourceful each day.",
  "I am courageous, resilient, adaptable, and resourceful with calm confidence.",
  "I am courageous, resilient, adaptable, and resourceful through every experience.",
  "I am courageous, resilient, adaptable, and resourceful with positive energy.",
  "I am courageous, resilient, adaptable, and resourceful in powerful ways.",
  "I am trusting my ability to learn, adapt, and grow each day.",
  "I am trusting my ability to learn, adapt, and grow with confidence.",
  "I am trusting my ability to learn, adapt, and grow through new experiences.",
  "I am trusting my ability to learn, adapt, and grow with joyful curiosity.",
  "I am trusting my ability to learn, adapt, and grow in beautiful ways.",
  "I am proud of my progress and excited about my future each day.",
  "I am proud of my progress and excited about my future with gratitude.",
  "I am proud of my progress and excited about my future through every milestone.",
  "I am proud of my progress and excited about my future with joyful anticipation.",
  "I am proud of my progress and excited about my future in beautiful ways.",
  "I am celebrating every meaningful step in my growth each day.",
  "I am celebrating every meaningful step in my growth with gratitude.",
  "I am celebrating every meaningful step in my growth through every milestone.",
  "I am celebrating every meaningful step in my growth with joyful energy.",
  "I am celebrating every meaningful step in my growth in beautiful ways.",
  "I am becoming the person I envision through purposeful action each day.",
  "I am becoming the person I envision through purposeful action with confidence.",
  "I am becoming the person I envision through purposeful action through consistent choices.",
  "I am becoming the person I envision through purposeful action with joyful dedication.",
  "I am becoming the person I envision through purposeful action in powerful ways.",
  "I am aligned with my values, goals, and highest vision each day.",
  "I am aligned with my values, goals, and highest vision with clarity.",
  "I am aligned with my values, goals, and highest vision through intentional choices.",
  "I am aligned with my values, goals, and highest vision with peaceful confidence.",
  "I am aligned with my values, goals, and highest vision in beautiful ways.",
  "I am worthy of extraordinary experiences and meaningful achievements each day.",
  "I am worthy of extraordinary experiences and meaningful achievements with confidence.",
  "I am worthy of extraordinary experiences and meaningful achievements through purposeful action.",
  "I am worthy of extraordinary experiences and meaningful achievements with grateful energy.",
  "I am worthy of extraordinary experiences and meaningful achievements in beautiful ways.",
  "I am discovering new strengths within myself each day.",
  "I am discovering new strengths within myself with curiosity.",
  "I am discovering new strengths within myself through meaningful experiences.",
  "I am discovering new strengths within myself with joyful confidence.",
  "I am discovering new strengths within myself in beautiful ways.",
  "I am expanding my perspective and understanding each day.",
  "I am expanding my perspective and understanding with curiosity.",
  "I am expanding my perspective and understanding through learning.",
  "I am expanding my perspective and understanding with thoughtful awareness.",
  "I am expanding my perspective and understanding in exciting ways.",
  "I am cultivating patience, presence, and positive perspective each day.",
  "I am cultivating patience, presence, and positive perspective with gentle confidence.",
  "I am cultivating patience, presence, and positive perspective through mindful practice.",
  "I am cultivating patience, presence, and positive perspective with joyful intention.",
  "I am cultivating patience, presence, and positive perspective in beautiful ways.",
  "I am living with intention, integrity, and authenticity each day.",
  "I am living with intention, integrity, and authenticity with confidence.",
  "I am living with intention, integrity, and authenticity through thoughtful choices.",
  "I am living with intention, integrity, and authenticity with peaceful strength.",
  "I am living with intention, integrity, and authenticity in meaningful ways.",
  "I am creating routines that make my life feel organized and fulfilling each day.",
  "I am creating routines that make my life feel organized and fulfilling with joyful consistency.",
  "I am creating routines that make my life feel organized and fulfilling through intentional planning.",
  "I am creating routines that make my life feel organized and fulfilling with calm energy.",
  "I am creating routines that make my life feel organized and fulfilling in beautiful ways.",
  "I am making thoughtful decisions that support my future each day.",
  "I am making thoughtful decisions that support my future with clarity.",
  "I am making thoughtful decisions that support my future through wise reflection.",
  "I am making thoughtful decisions that support my future with confident action.",
  "I am making thoughtful decisions that support my future in powerful ways.",
  "I am welcoming positive change and exciting growth each day.",
  "I am welcoming positive change and exciting growth with openness.",
  "I am welcoming positive change and exciting growth through courageous action.",
  "I am welcoming positive change and exciting growth with joyful energy.",
  "I am welcoming positive change and exciting growth in beautiful ways.",
  "I am building a future that reflects my dreams and values each day.",
  "I am building a future that reflects my dreams and values with purpose.",
  "I am building a future that reflects my dreams and values through consistent action.",
  "I am building a future that reflects my dreams and values with creative energy.",
  "I am building a future that reflects my dreams and values in beautiful ways.",
  "I am worthy of meaningful success created with integrity each day.",
  "I am worthy of meaningful success created with integrity with confidence.",
  "I am worthy of meaningful success created with integrity through valuable contribution.",
  "I am worthy of meaningful success created with integrity with joyful dedication.",
  "I am worthy of meaningful success created with integrity in beautiful ways.",
  "I am deeply connected to my purpose and potential each day.",
  "I am deeply connected to my purpose and potential with clarity.",
  "I am deeply connected to my purpose and potential through meaningful action.",
  "I am deeply connected to my purpose and potential with joyful confidence.",
  "I am deeply connected to my purpose and potential in beautiful ways.",
  "I am a powerful creator of positive possibilities each day.",
  "I am a powerful creator of positive possibilities with confidence.",
  "I am a powerful creator of positive possibilities through inspired action.",
  "I am a powerful creator of positive possibilities with joyful energy.",
  "I am a powerful creator of positive possibilities in beautiful ways.",
  "I am capable of remarkable growth through learning and practice each day.",
  "I am capable of remarkable growth through learning and practice with curiosity.",
  "I am capable of remarkable growth through learning and practice through consistent effort.",
  "I am capable of remarkable growth through learning and practice with joyful dedication.",
  "I am capable of remarkable growth through learning and practice in beautiful ways.",
  "I am building confidence through every action I take each day.",
  "I am building confidence through every action I take with calm strength.",
  "I am building confidence through every action I take through meaningful progress.",
  "I am building confidence through every action I take with joyful energy.",
  "I am building confidence through every action I take in powerful ways.",
  "I am making my goals clearer and my actions stronger each day.",
  "I am making my goals clearer and my actions stronger with intention.",
  "I am making my goals clearer and my actions stronger through thoughtful planning.",
  "I am making my goals clearer and my actions stronger with confident focus.",
  "I am making my goals clearer and my actions stronger in beautiful ways.",
  "I am creating meaningful memories and joyful experiences each day.",
  "I am creating meaningful memories and joyful experiences with gratitude.",
  "I am creating meaningful memories and joyful experiences through genuine presence.",
  "I am creating meaningful memories and joyful experiences with an open heart.",
  "I am creating meaningful memories and joyful experiences in beautiful ways.",
  "I am appreciating the beauty in my everyday life each day.",
  "I am appreciating the beauty in my everyday life with gratitude.",
  "I am appreciating the beauty in my everyday life through mindful presence.",
  "I am appreciating the beauty in my everyday life with joyful awareness.",
  "I am appreciating the beauty in my everyday life in beautiful ways.",
  "I am bringing enthusiasm, curiosity, and energy to my learning each day.",
  "I am bringing enthusiasm, curiosity, and energy to my learning with joyful focus.",
  "I am bringing enthusiasm, curiosity, and energy to my learning through meaningful practice.",
  "I am bringing enthusiasm, curiosity, and energy to my learning with confident action.",
  "I am bringing enthusiasm, curiosity, and energy to my learning in exciting ways.",
  "I am developing leadership, initiative, and responsibility each day.",
  "I am developing leadership, initiative, and responsibility with confidence.",
  "I am developing leadership, initiative, and responsibility through purposeful action.",
  "I am developing leadership, initiative, and responsibility with thoughtful decisions.",
  "I am developing leadership, initiative, and responsibility in powerful ways.",
  "I am becoming a dependable and capable person each day.",
  "I am becoming a dependable and capable person with integrity.",
  "I am becoming a dependable and capable person through consistent action.",
  "I am becoming a dependable and capable person with joyful dedication.",
  "I am becoming a dependable and capable person in beautiful ways.",
  "I am building a strong personal identity rooted in growth and purpose each day.",
  "I am building a strong personal identity rooted in growth and purpose with confidence.",
  "I am building a strong personal identity rooted in growth and purpose through meaningful choices.",
  "I am building a strong personal identity rooted in growth and purpose with authentic energy.",
  "I am building a strong personal identity rooted in growth and purpose in beautiful ways.",
  "I am giving my dreams the energy and attention they deserve each day.",
  "I am giving my dreams the energy and attention they deserve with love.",
  "I am giving my dreams the energy and attention they deserve through focused action.",
  "I am giving my dreams the energy and attention they deserve with joyful commitment.",
  "I am giving my dreams the energy and attention they deserve in powerful ways.",
  "I am transforming inspiration into consistent action each day.",
  "I am transforming inspiration into consistent action with confidence.",
  "I am transforming inspiration into consistent action through purposeful routines.",
  "I am transforming inspiration into consistent action with creative energy.",
  "I am transforming inspiration into consistent action in beautiful ways.",
  "I am making space for curiosity, creativity, and meaningful discovery each day.",
  "I am making space for curiosity, creativity, and meaningful discovery with joy.",
  "I am making space for curiosity, creativity, and meaningful discovery through open exploration.",
  "I am making space for curiosity, creativity, and meaningful discovery with inspired energy.",
  "I am making space for curiosity, creativity, and meaningful discovery in exciting ways.",
  "I am learning from every experience and growing through every lesson each day.",
  "I am learning from every experience and growing through every lesson with gratitude.",
  "I am learning from every experience and growing through every lesson through thoughtful reflection.",
  "I am learning from every experience and growing through every lesson with curious energy.",
  "I am learning from every experience and growing through every lesson in beautiful ways.",
  "I am cultivating a calm mind and a confident heart each day.",
  "I am cultivating a calm mind and a confident heart with gentle strength.",
  "I am cultivating a calm mind and a confident heart through mindful moments.",
  "I am cultivating a calm mind and a confident heart with positive energy.",
  "I am cultivating a calm mind and a confident heart in beautiful ways.",
  "I am bringing my best qualities into every opportunity each day.",
  "I am bringing my best qualities into every opportunity with confidence.",
  "I am bringing my best qualities into every opportunity through authentic action.",
  "I am bringing my best qualities into every opportunity with joyful energy.",
  "I am bringing my best qualities into every opportunity in meaningful ways.",
  "I am creating value through my knowledge, skills, and creativity each day.",
  "I am creating value through my knowledge, skills, and creativity with confidence.",
  "I am creating value through my knowledge, skills, and creativity through meaningful work.",
  "I am creating value through my knowledge, skills, and creativity with inspired energy.",
  "I am creating value through my knowledge, skills, and creativity in powerful ways.",
  "I am becoming more capable with every skill I practice each day.",
  "I am becoming more capable with every skill I practice with curiosity.",
  "I am becoming more capable with every skill I practice through joyful practice.",
  "I am becoming more capable with every skill I practice with steady dedication.",
  "I am becoming more capable with every skill I practice in beautiful ways.",
  "I am building a life that feels balanced, purposeful, and joyful each day.",
  "I am building a life that feels balanced, purposeful, and joyful with intention.",
  "I am building a life that feels balanced, purposeful, and joyful through thoughtful choices.",
  "I am building a life that feels balanced, purposeful, and joyful with grateful energy.",
  "I am building a life that feels balanced, purposeful, and joyful in beautiful ways.",
  "I am honoring my goals with patience, focus, and consistency each day.",
  "I am honoring my goals with patience, focus, and consistency with confidence.",
  "I am honoring my goals with patience, focus, and consistency through purposeful routines.",
  "I am honoring my goals with patience, focus, and consistency with joyful dedication.",
  "I am honoring my goals with patience, focus, and consistency in powerful ways.",
  "I am choosing progress, learning, and possibility each day.",
  "I am choosing progress, learning, and possibility with enthusiasm.",
  "I am choosing progress, learning, and possibility through meaningful action.",
  "I am choosing progress, learning, and possibility with curious energy.",
  "I am choosing progress, learning, and possibility in beautiful ways.",
  "I am grateful for my strengths, talents, and unique perspective each day.",
  "I am grateful for my strengths, talents, and unique perspective with appreciation.",
  "I am grateful for my strengths, talents, and unique perspective through self-discovery.",
  "I am grateful for my strengths, talents, and unique perspective with joyful confidence.",
  "I am grateful for my strengths, talents, and unique perspective in beautiful ways.",
  "I am confident that my consistent actions create meaningful results each day.",
  "I am confident that my consistent actions create meaningful results with purpose.",
  "I am confident that my consistent actions create meaningful results through focused routines.",
  "I am confident that my consistent actions create meaningful results with joyful energy.",
  "I am confident that my consistent actions create meaningful results in powerful ways.",
  "I am building inner strength through self-awareness and positive choices each day.",
  "I am building inner strength through self-awareness and positive choices with confidence.",
  "I am building inner strength through self-awareness and positive choices through mindful practice.",
  "I am building inner strength through self-awareness and positive choices with loving intention.",
  "I am building inner strength through self-awareness and positive choices in beautiful ways.",
  "I am becoming more focused, capable, and confident every day with joyful energy.",
  "I am becoming more focused, capable, and confident every day through meaningful practice.",
  "I am becoming more focused, capable, and confident every day with purposeful action.",
  "I am becoming more focused, capable, and confident every day with calm strength.",
  "I am becoming more focused, capable, and confident every day in beautiful ways.",
  "I am welcoming abundance into every meaningful area of my life each day.",
  "I am welcoming abundance into every meaningful area of my life with gratitude.",
  "I am welcoming abundance into every meaningful area of my life through valuable action.",
  "I am welcoming abundance into every meaningful area of my life with an open heart.",
  "I am welcoming abundance into every meaningful area of my life in beautiful ways.",
];

function shuffleVisionImages(images: VisionImage[]) {
  const shuffled = [...images];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [
      shuffled[randomIndex],
      shuffled[index],
    ];
  }

  return shuffled;
}

/*
 * =========================
 * DATE HELPERS
 * =========================
 */

function getDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeDate(value?: string) {
  if (!value) return null;

  const trimmed = value.trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  const parsed = new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return getDateKey(parsed);
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/*
 * =========================
 * TODAY'S HABIT SCHEDULE
 * =========================
 */

function isHabitScheduledToday(habit: Habit, plannerStartDateValue: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dateKey = getDateKey(today);
  const startDateKey = normalizeDate(habit.startDate);
  const endDateKey = normalizeDate(habit.endDate);

  // Permanent habit dates are the source of truth.
  // A habit that starts in the future must not appear on Home.
  if (startDateKey && dateKey < startDateKey) return false;
  if (endDateKey && dateKey > endDateKey) return false;

  const plannerStart = plannerStartDateValue
    ? new Date(`${plannerStartDateValue}T00:00:00`)
    : new Date();
  plannerStart.setHours(0, 0, 0, 0);

  // Legacy habits may not have permanent dates, so fall back to
  // their planner Day 1 / Day N settings.
  const plannerDayNumber =
    Math.floor(
      (today.getTime() - plannerStart.getTime()) / (24 * 60 * 60 * 1000),
    ) + 1;

  const startDay =
    typeof habit.startDay === "number" && Number.isFinite(habit.startDay)
      ? habit.startDay
      : 1;

  const endDay =
    typeof habit.endDay === "number" && Number.isFinite(habit.endDay)
      ? habit.endDay
      : 999999;

  if (!startDateKey) {
    if (plannerDayNumber < startDay || plannerDayNumber > endDay) {
      return false;
    }
  }

  const frequency = String(habit.frequency ?? "daily").toLowerCase();

  if (
    frequency.includes("weekly") ||
    frequency.includes("weekday") ||
    frequency.includes("selected")
  ) {
    if (!habit.weekdays || habit.weekdays.length === 0) return true;

    const todayIndex = today.getDay();
    const names = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    return habit.weekdays.some((day) => {
      if (typeof day === "number") return day === todayIndex;
      const value = String(day).toLowerCase();
      return (
        value === names[todayIndex] ||
        value.slice(0, 3) === names[todayIndex].slice(0, 3)
      );
    });
  }

  let interval = 1;

  if (habit.repeatEvery && habit.repeatEvery > 0) {
    interval = habit.repeatEvery;
  } else if (
    frequency.includes("every2") ||
    frequency.includes("every 2") ||
    frequency.includes("2 days")
  ) {
    interval = 2;
  } else if (
    frequency.includes("every3") ||
    frequency.includes("every 3") ||
    frequency.includes("3 days")
  ) {
    interval = 3;
  }

  if (interval > 1) {
    // For current habits, recurrence is anchored to the actual
    // calendar date on which the habit starts.
    if (startDateKey) {
      const habitStart = parseDateKey(startDateKey);
      habitStart.setHours(0, 0, 0, 0);
      const difference = Math.floor(
        (today.getTime() - habitStart.getTime()) / (24 * 60 * 60 * 1000),
      );
      return difference >= 0 && difference % interval === 0;
    }

    // Legacy habits without startDate.
    const difference = plannerDayNumber - startDay;
    return difference >= 0 && difference % interval === 0;
  }

  return true;
}

/*
 * =========================
 * HOME SCHEDULE CALCULATOR
 * =========================
 */

const calculateHabitScheduledOnDate = (
  habit: Habit,
  date: Date,
  plannerStartDate: Date,
) => {
  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  const dateOnly = new Date(date);
  dateOnly.setHours(0, 0, 0, 0);

  const dateKey = getDateKey(dateOnly);
  const startDateKey = normalizeDate(habit.startDate);
  const endDateKey = normalizeDate(habit.endDate);

  if (startDateKey && dateKey < startDateKey) return false;
  if (endDateKey && dateKey > endDateKey) return false;

  const plannerStartOnly = new Date(plannerStartDate);
  plannerStartOnly.setHours(0, 0, 0, 0);

  const plannerDayNumber =
    Math.floor(
      (dateOnly.getTime() - plannerStartOnly.getTime()) / millisecondsPerDay,
    ) + 1;

  const startDay =
    typeof habit.startDay === "number" && Number.isFinite(habit.startDay)
      ? habit.startDay
      : 1;

  const endDay =
    typeof habit.endDay === "number" && Number.isFinite(habit.endDay)
      ? habit.endDay
      : 999999;

  if (
    !startDateKey &&
    (plannerDayNumber < startDay || plannerDayNumber > endDay)
  ) {
    return false;
  }

  const frequency = String(habit.frequency ?? "daily").toLowerCase();

  if (
    frequency.includes("weekly") ||
    frequency.includes("weekday") ||
    frequency.includes("selected")
  ) {
    if (!habit.weekdays || habit.weekdays.length === 0) return true;

    const dayIndex = dateOnly.getDay();
    const names = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    return habit.weekdays.some((day) => {
      if (typeof day === "number") return day === dayIndex;
      const value = String(day).toLowerCase();
      return (
        value === names[dayIndex] ||
        value.slice(0, 3) === names[dayIndex].slice(0, 3)
      );
    });
  }

  let interval = 1;

  if (habit.repeatEvery && habit.repeatEvery > 0) {
    interval = habit.repeatEvery;
  } else if (
    frequency.includes("every2") ||
    frequency.includes("every 2") ||
    frequency.includes("2 days")
  ) {
    interval = 2;
  } else if (
    frequency.includes("every3") ||
    frequency.includes("every 3") ||
    frequency.includes("3 days")
  ) {
    interval = 3;
  }

  if (interval > 1) {
    if (startDateKey) {
      const habitStart = parseDateKey(startDateKey);
      habitStart.setHours(0, 0, 0, 0);
      const difference = Math.floor(
        (dateOnly.getTime() - habitStart.getTime()) / millisecondsPerDay,
      );
      return difference >= 0 && difference % interval === 0;
    }

    const difference = plannerDayNumber - startDay;
    return difference >= 0 && difference % interval === 0;
  }

  return true;
};

export default function HomeScreen() {
  const router = useRouter();

  const { colors, isDark } = useNexaTheme();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [habits, setHabits] = useState<Habit[]>([]);
  const [completedHabits, setCompletedHabits] = useState<number[]>([]);
  const [plannerStartDate, setPlannerStartDate] = useState("");
  const [currentDateKey, setCurrentDateKey] = useState(() => getDateKey());
  const [affirmationIndex, setAffirmationIndex] = useState(() =>
    Math.floor(Math.random() * AFFIRMATIONS.length),
  );

  const [visionImages, setVisionImages] = useState<VisionImage[]>([]);
  const [visionImagesLoaded, setVisionImagesLoaded] = useState(false);
  const [visionDisplayImages, setVisionDisplayImages] = useState<VisionImage[]>(
    [],
  );

  const [isManagingVisions, setIsManagingVisions] = useState(false);

  const visionAnimation = useRef(new Animated.Value(0)).current;

  const [visionSetWidth, setVisionSetWidth] = useState(0);

  /*
   * =========================
   * REAL CONSISTENCY TREND
   * =========================
   */

  const [trendData, setTrendData] = useState<number[]>([0]);
  const [trendDates, setTrendDates] = useState<string[]>(["—"]);
  const [trendDirection, setTrendDirection] = useState("→ Steady");

  const today = useMemo(() => {
    const current = currentDateKey
      ? new Date(`${currentDateKey}T00:00:00`)
      : new Date();

    return {
      weekday: current.toLocaleDateString("en-US", {
        weekday: "long",
      }),
      date: current.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
      }),
    };
  }, [currentDateKey]);

  /*
   * =========================
   * LOAD COMPLETE CONSISTENCY HISTORY
   * =========================
   */

  const loadTrendData = async () => {
    try {
      const [savedHabits, savedCompletions, savedPlannerStart] =
        await Promise.all([
          AsyncStorage.getItem(HABITS_STORAGE_KEY),
          AsyncStorage.getItem(COMPLETIONS_STORAGE_KEY),
          AsyncStorage.getItem(PLANNER_START_DATE_KEY),
        ]);

      const loadedHabits: Habit[] = savedHabits ? JSON.parse(savedHabits) : [];

      const completionHistory: Record<string, number[]> = savedCompletions
        ? JSON.parse(savedCompletions)
        : {};

      const plannerStartDate = savedPlannerStart
        ? new Date(`${savedPlannerStart}T00:00:00`)
        : new Date();

      plannerStartDate.setHours(0, 0, 0, 0);

      /*
       * Complete history starts from the earliest meaningful
       * planner/habit start date and continues through today.
       */
      let historyStartDate = new Date(plannerStartDate);

      for (const habit of loadedHabits) {
        const habitStart = normalizeDate(habit.startDate);

        if (habitStart) {
          const candidate = parseDateKey(habitStart);

          if (candidate < historyStartDate) {
            historyStartDate = candidate;
          }
        }
      }

      const todayDate = new Date();
      todayDate.setHours(0, 0, 0, 0);

      if (historyStartDate > todayDate) {
        historyStartDate = new Date(todayDate);
      }

      const values: number[] = [];
      const labels: string[] = [];

      const cursor = new Date(historyStartDate);

      while (cursor <= todayDate) {
        const date = new Date(cursor);
        const dateKey = getDateKey(date);

        const scheduledHabits = loadedHabits.filter((habit) =>
          calculateHabitScheduledOnDate(habit, date, plannerStartDate),
        );

        const completedIds = completionHistory[dateKey] || [];

        const completedCount = scheduledHabits.filter((habit) =>
          completedIds.includes(habit.id),
        ).length;

        const percentage =
          scheduledHabits.length === 0
            ? 0
            : Math.round((completedCount / scheduledHabits.length) * 100);

        values.push(percentage);

        labels.push(
          date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
        );

        cursor.setDate(cursor.getDate() + 1);
      }

      if (values.length === 0) {
        values.push(0);
        labels.push("—");
      }

      setTrendData(values);
      setTrendDates(labels);

      /*
       * Compare the earliest part of the journey
       * with the latest part to determine direction.
       */
      const comparisonSize = Math.max(
        1,
        Math.min(7, Math.floor(values.length / 3)),
      );

      const firstSegment = values.slice(0, comparisonSize);
      const lastSegment = values.slice(-comparisonSize);

      const firstAverage =
        firstSegment.reduce((sum, value) => sum + value, 0) /
        firstSegment.length;

      const lastAverage =
        lastSegment.reduce((sum, value) => sum + value, 0) / lastSegment.length;

      if (lastAverage > firstAverage + 5) {
        setTrendDirection("↗ Growing");
      } else if (lastAverage < firstAverage - 5) {
        setTrendDirection("↘ Declining");
      } else {
        setTrendDirection("→ Steady");
      }
    } catch (error) {
      console.log("Could not load consistency trend:", error);
    }
  };

  /*
   * =========================
   * LOAD HABITS WHEN HOME OPENS
   * =========================
   */

  useFocusEffect(
    useCallback(() => {
      const loadHabits = async () => {
        try {
          const savedHabits = await AsyncStorage.getItem(HABITS_STORAGE_KEY);

          if (savedHabits) {
            const parsed: Habit[] = JSON.parse(savedHabits);

            setHabits(Array.isArray(parsed) ? parsed : []);
          } else {
            setHabits([]);
          }

          const todayKey = getDateKey();
          setCurrentDateKey(todayKey);

          const savedPlannerStart = await AsyncStorage.getItem(
            PLANNER_START_DATE_KEY,
          );

          setPlannerStartDate(
            savedPlannerStart && /^\d{4}-\d{2}-\d{2}$/.test(savedPlannerStart)
              ? savedPlannerStart
              : getDateKey(),
          );

          const savedCompletions = await AsyncStorage.getItem(
            COMPLETIONS_STORAGE_KEY,
          );

          if (savedCompletions) {
            const parsedCompletions: Record<string, number[]> =
              JSON.parse(savedCompletions);

            const todayKey = getDateKey();

            setCompletedHabits(parsedCompletions[todayKey] || []);
          } else {
            setCompletedHabits([]);
          }

          /*
           * Refresh real graph data
           * whenever Home gets focus.
           */

          await loadTrendData();
        } catch (error) {
          console.log("Could not load habits:", error);
        }
      };

      loadHabits();
    }, []),
  );

  /*
   * =========================
   * TODAY'S ACTIVE HABITS
   * =========================
   */

  const todaysHabits = useMemo(() => {
    return habits.filter((habit) =>
      isHabitScheduledToday(habit, plannerStartDate),
    );
  }, [habits, plannerStartDate]);

  /*
   * =========================
   * SAVE COMPLETION
   * =========================
   */

  const saveCompletedHabits = async (updated: number[]) => {
    try {
      const saved = await AsyncStorage.getItem(COMPLETIONS_STORAGE_KEY);

      const history: Record<string, number[]> = saved ? JSON.parse(saved) : {};

      history[getDateKey()] = updated;

      await AsyncStorage.setItem(
        COMPLETIONS_STORAGE_KEY,
        JSON.stringify(history),
      );
    } catch (error) {
      console.log("Could not save habit completion:", error);
    }
  };

  /*
   * =========================
   * TOGGLE HABIT
   * =========================
   */

  const toggleHabit = async (id: number) => {
    const updated = completedHabits.includes(id)
      ? completedHabits.filter((habitId) => habitId !== id)
      : [...completedHabits, id];

    setCompletedHabits(updated);

    await saveCompletedHabits(updated);
    await loadTrendData();
  };

  const completedCount = todaysHabits.filter((habit) =>
    completedHabits.includes(habit.id),
  ).length;

  const totalHabits = todaysHabits.length;

  const consistency =
    totalHabits === 0 ? 0 : Math.round((completedCount / totalHabits) * 100);

  // /*
  //  * =========================
  //  * SYNC NEXA WIDGET
  //  * =========================
  //  */

  // useEffect(() => {
  //   try {
  //
  // }, []);

  /*
   * =========================
   * LOAD VISION IMAGES
   * =========================
   */

  useEffect(() => {
    const loadVisionImages = async () => {
      try {
        const saved = await AsyncStorage.getItem(VISION_STORAGE_KEY);

        if (!saved) {
          setVisionImagesLoaded(true);
          return;
        }

        const parsed: VisionImage[] = JSON.parse(saved);

        if (!Array.isArray(parsed)) {
          setVisionImagesLoaded(true);
          return;
        }

        const usableImages: VisionImage[] = [];

        for (const image of parsed) {
          if (!image?.uri) continue;

          if (image.uri.startsWith(FileSystem.documentDirectory || "")) {
            usableImages.push(image);
            continue;
          }

          try {
            const id = image.id || `${Date.now()}-${Math.random()}`;
            const extensionMatch = image.uri.match(
              /\.([a-zA-Z0-9]+)(?:\?.*)?$/,
            );
            const extension = extensionMatch?.[1] || "jpg";
            const destination = `${FileSystem.documentDirectory}nexa-vision-${id}.${extension}`;

            await FileSystem.copyAsync({
              from: image.uri,
              to: destination,
            });

            usableImages.push({
              ...image,
              id,
              uri: destination,
            });
          } catch (error) {
            console.log("Could not migrate vision image:", error);
          }
        }

        setVisionImages(usableImages);
        setVisionImagesLoaded(true);

        if (usableImages.length !== parsed.length) {
          await AsyncStorage.setItem(
            VISION_STORAGE_KEY,
            JSON.stringify(usableImages),
          );
        }
      } catch (error) {
        console.log("Could not load vision images:", error);
      }
    };

    loadVisionImages();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!visionImagesLoaded) return;

      setVisionDisplayImages(shuffleVisionImages(visionImages));
    }, [visionImages, visionImagesLoaded]),
  );

  /*
   * =========================
   * SAVE VISION IMAGES
   * =========================
   */

  useEffect(() => {
    if (!visionImagesLoaded) return;

    const saveVisionImages = async () => {
      try {
        await AsyncStorage.setItem(
          VISION_STORAGE_KEY,
          JSON.stringify(visionImages),
        );
      } catch (error) {
        console.log("Could not save vision images:", error);
      }
    };

    saveVisionImages();
  }, [visionImages, visionImagesLoaded]);

  /*
   * =========================
   * ADD VISION IMAGES
   * =========================
   */

  const pickVisionImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 0,
      allowsEditing: false,
      quality: 1,
    });

    if (result.canceled || result.assets.length === 0) {
      return;
    }

    const newImages: VisionImage[] = [];

    for (let index = 0; index < result.assets.length; index += 1) {
      const asset = result.assets[index];
      const id = `${Date.now()}-${index}-${Math.random()}`;
      const extensionMatch = asset.uri.match(/\.([a-zA-Z0-9]+)(?:\?.*)?$/);
      const extension = extensionMatch?.[1] || "jpg";
      const destination = `${FileSystem.documentDirectory}nexa-vision-${id}.${extension}`;

      try {
        await FileSystem.copyAsync({
          from: asset.uri,
          to: destination,
        });

        newImages.push({
          id,
          uri: destination,
          width: asset.width || 1,
          height: asset.height || 1,
        });
      } catch (error) {
        console.log("Could not permanently store vision image:", error);
      }
    }

    if (newImages.length > 0) {
      setVisionImages((current) => [...current, ...newImages]);
    }
  };

  /*
   * =========================
   * REMOVE VISION
   * =========================
   */

  const removeVisionImage = (id: string) => {
    setVisionImages((current) => current.filter((image) => image.id !== id));
  };

  /*
   * =========================
   * VISION REEL ANIMATION
   * =========================
   */

  useEffect(() => {
    if (visionImages.length === 0 || visionSetWidth <= 0) {
      visionAnimation.stopAnimation();

      visionAnimation.setValue(0);

      return;
    }

    const duration = Math.max(7000, visionSetWidth * 14);

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(visionAnimation, {
          toValue: -visionSetWidth,
          duration,
          useNativeDriver: true,
        }),

        Animated.timing(visionAnimation, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [visionDisplayImages, visionSetWidth, visionAnimation]);

  /*
   * =========================
   * AFFIRMATIONS
   * =========================
   */

  const showNextAffirmation = () => {
    setAffirmationIndex((current) => (current + 1) % AFFIRMATIONS.length);
  };

  const trendAverage = Math.round(
    trendData.length
      ? trendData.reduce((sum, value) => sum + value, 0) / trendData.length
      : 0,
  );

  const bestTrend = trendData.length ? Math.max(...trendData) : 0;
  const bestTrendIndex = trendData.length
    ? trendData.lastIndexOf(bestTrend)
    : 0;
  const bestTrendDay = trendDates[bestTrendIndex] || "—";

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* GREETING */}

        <View style={styles.greeting}>
          <Text style={styles.brand}>NEXA</Text>

          <View style={styles.greetingRow}>
            <View style={styles.greetingText}>
              <Text style={styles.title}>Become your next self.</Text>

              <Text style={styles.subtitle}>
                {today.weekday}, {today.date}
              </Text>
            </View>

            <Pressable
              style={styles.profileCircle}
              onPress={() => router.push("/settings")}
            >
              <Text style={styles.profileText}>Y</Text>
            </Pressable>
          </View>
        </View>

        {/* TODAY'S CONSISTENCY */}

        <View style={styles.consistencyCard}>
          <View style={styles.consistencyTop}>
            <View style={styles.consistencyInfo}>
              <Text style={styles.smallLabel}>TODAY'S CONSISTENCY</Text>

              <Text style={styles.consistencyTitle}>
                {totalHabits === 0
                  ? "Your day starts here."
                  : consistency === 100
                    ? "All done. Beautiful work."
                    : consistency > 0
                      ? "Keep the momentum going."
                      : "Your day starts here."}
              </Text>

              <Text style={styles.consistencyDescription}>
                Every completed habit strengthens your consistency.
              </Text>
            </View>

            <View style={styles.consistencyCircle}>
              <Text style={styles.consistencyNumber}>{consistency}%</Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${consistency}%`,
                },
              ]}
            />
          </View>

          <View style={styles.consistencyFooter}>
            <Text style={styles.footerMuted}>
              {completedCount} of {totalHabits} completed
            </Text>

            <Text style={styles.footerMuted}>Today</Text>
          </View>
        </View>

        {/* TODAY'S HABITS */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Today's habits</Text>

            <Text style={styles.sectionSubtitle}>
              Mark each one as you complete it.
            </Text>
          </View>

          <Pressable onPress={() => router.push("/habits")}>
            <Text style={styles.viewAll}>Planner →</Text>
          </Pressable>
        </View>

        <View style={styles.habitList}>
          {todaysHabits.length === 0 ? (
            <Pressable
              style={styles.emptyHabitCard}
              onPress={() => router.push("/habits")}
            >
              <View style={styles.emptyHabitIcon}>
                <Text style={styles.emptyHabitEmoji}>＋</Text>
              </View>

              <View style={styles.emptyHabitInfo}>
                <Text style={styles.emptyHabitTitle}>
                  No habits scheduled for today.
                </Text>

                <Text style={styles.emptyHabitSubtitle}>
                  Add your habits in the Planner and they will appear here.
                </Text>
              </View>

              <Text style={styles.emptyHabitArrow}>›</Text>
            </Pressable>
          ) : (
            todaysHabits.map((habit) => {
              const completed = completedHabits.includes(habit.id);

              return (
                <Pressable
                  key={habit.id}
                  onPress={() => toggleHabit(habit.id)}
                  style={[
                    styles.habitCard,
                    completed && styles.habitCardCompleted,
                  ]}
                >
                  <View
                    style={[
                      styles.habitIcon,
                      completed && styles.habitIconCompleted,
                    ]}
                  >
                    <Text style={styles.habitEmoji}>{habit.emoji || "✓"}</Text>
                  </View>

                  <View style={styles.habitInfo}>
                    <Text
                      style={[
                        styles.habitName,
                        completed && styles.habitNameCompleted,
                      ]}
                    >
                      {habit.name}
                    </Text>

                    <Text style={styles.habitCategory}>
                      {habit.category || "Personal"}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.checkCircle,
                      completed && styles.checkCircleCompleted,
                    ]}
                  >
                    {completed && <Text style={styles.checkMark}>✓</Text>}
                  </View>
                </Pressable>
              );
            })
          )}
        </View>

        {/* AFFIRMATIONS */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Your mindset</Text>

            <Text style={styles.sectionSubtitle}>
              A thought for your journey.
            </Text>
          </View>
        </View>

        <Pressable style={styles.affirmationCard} onPress={showNextAffirmation}>
          <View style={styles.affirmationHeader}>
            <Text style={styles.affirmationLabel}>DAILY AFFIRMATION</Text>

            <Text style={styles.sparkle}>✦</Text>
          </View>

          <Text style={styles.affirmationText}>
            {AFFIRMATIONS[affirmationIndex]}
          </Text>

          <View style={styles.affirmationFooter}>
            <View style={styles.dots}>
              {[0, 1, 2, 3, 4].map((dot) => (
                <View
                  key={dot}
                  style={[
                    styles.dot,
                    affirmationIndex % 5 === dot && styles.activeDot,
                  ]}
                />
              ))}
            </View>

            <Text style={styles.tapText}>Tap for another</Text>
          </View>
        </Pressable>

        {/* VISION REEL */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Vision Reel</Text>

            <Text style={styles.sectionSubtitle}>
              Keep your future in sight.
            </Text>
          </View>

          <View style={styles.visionHeaderActions}>
            {visionImages.length > 0 && (
              <Pressable
                style={styles.manageVisionSmall}
                onPress={() => setIsManagingVisions((current) => !current)}
              >
                <Text style={styles.manageVisionSmallText}>
                  {isManagingVisions ? "Done" : "Manage"}
                </Text>
              </Pressable>
            )}

            <Pressable style={styles.addVisionSmall} onPress={pickVisionImages}>
              <Text style={styles.addVisionSmallText}>＋ Add</Text>
            </Pressable>
          </View>
        </View>

        {/* MANAGE VISION STACK */}

        {isManagingVisions && visionImages.length > 0 && (
          <View style={styles.manageVisionCard}>
            <View style={styles.manageVisionHeader}>
              <View>
                <Text style={styles.manageVisionTitle}>Your vision stack</Text>

                <Text style={styles.manageVisionSubtitle}>
                  Choose the images you want to keep in your reel.
                </Text>
              </View>

              <Text style={styles.manageVisionCount}>
                {visionImages.length}
              </Text>
            </View>

            <View style={styles.manageStack}>
              {visionImages.map((image, index) => (
                <View key={image.id} style={styles.manageVisionItem}>
                  <View style={styles.manageImageFrame}>
                    <Image
                      source={{
                        uri: image.uri,
                      }}
                      style={styles.manageImage}
                      resizeMode="cover"
                    />
                  </View>

                  <View style={styles.manageVisionInfo}>
                    <Text style={styles.manageVisionNumber}>
                      VISION {index + 1}
                    </Text>

                    <Text style={styles.manageVisionKeep}>
                      Included in reel
                    </Text>
                  </View>

                  <Pressable
                    style={styles.removeVisionButton}
                    onPress={() => removeVisionImage(image.id)}
                  >
                    <Text style={styles.removeVisionText}>Remove</Text>
                  </Pressable>
                </View>
              ))}
            </View>

            <Pressable
              style={styles.manageAddButton}
              onPress={pickVisionImages}
            >
              <Text style={styles.manageAddButtonText}>
                ＋ Add more visions
              </Text>
            </Pressable>
          </View>
        )}

        {visionImages.length === 0 ? (
          <Pressable style={styles.visionEmptyCard} onPress={pickVisionImages}>
            <View style={styles.visionEmptyDecorOne} />

            <View style={styles.visionEmptyDecorTwo} />

            <Text style={styles.visionIcon}>✦</Text>

            <Text style={styles.visionTitle}>Your vision lives here.</Text>

            <Text style={styles.visionText}>
              Add the dreams, places, achievements, lifestyle and moments that
              inspire the person you're becoming.
            </Text>

            <View style={styles.visionButton}>
              <Text style={styles.visionButtonText}>Add your visions →</Text>
            </View>
          </Pressable>
        ) : (
          <View style={styles.visionReelCard}>
            <View style={styles.visionReelTop}>
              <Text style={styles.visionReelLabel}>
                YOUR FUTURE • YOUR DIRECTION
              </Text>

              <Text style={styles.visionCount}>
                {visionImages.length}{" "}
                {visionImages.length === 1 ? "vision" : "visions"}
              </Text>
            </View>

            <View style={styles.reelViewport}>
              <Animated.View
                style={[
                  styles.reelTrack,
                  {
                    transform: [
                      {
                        translateX: visionAnimation,
                      },
                    ],
                  },
                ]}
              >
                <View
                  style={styles.reelSet}
                  onLayout={(event) => {
                    const width = event.nativeEvent.layout.width;

                    if (width > 0 && width !== visionSetWidth) {
                      setVisionSetWidth(width);
                    }
                  }}
                >
                  {visionDisplayImages.map((image) => {
                    const ratio = image.width / image.height;

                    const imageHeight = 290;

                    const imageWidth = Math.max(
                      165,
                      Math.min(410, imageHeight * ratio),
                    );

                    return (
                      <View
                        key={`first-${image.id}`}
                        style={[
                          styles.visionPhotoFrame,
                          {
                            width: imageWidth,
                            height: imageHeight,
                          },
                        ]}
                      >
                        <Image
                          source={{
                            uri: image.uri,
                          }}
                          style={styles.visionPhoto}
                          resizeMode="contain"
                        />
                      </View>
                    );
                  })}
                </View>

                <View style={styles.reelSet}>
                  {visionDisplayImages.map((image) => {
                    const ratio = image.width / image.height;

                    const imageHeight = 290;

                    const imageWidth = Math.max(
                      165,
                      Math.min(410, imageHeight * ratio),
                    );

                    return (
                      <View
                        key={`second-${image.id}`}
                        style={[
                          styles.visionPhotoFrame,
                          {
                            width: imageWidth,
                            height: imageHeight,
                          },
                        ]}
                      >
                        <Image
                          source={{
                            uri: image.uri,
                          }}
                          style={styles.visionPhoto}
                          resizeMode="contain"
                        />
                      </View>
                    );
                  })}
                </View>
              </Animated.View>

              <View pointerEvents="none" style={styles.reelLeftFade} />

              <View pointerEvents="none" style={styles.reelRightFade} />
            </View>

            <View style={styles.visionReelBottom}>
              <View style={styles.reelIndicator}>
                <View style={styles.reelIndicatorActive} />

                <View style={styles.reelIndicatorInactive} />

                <View style={styles.reelIndicatorInactive} />
              </View>

              <Pressable
                style={styles.addVisionButton}
                onPress={pickVisionImages}
              >
                <Text style={styles.addVisionButtonText}>
                  ＋ Add more visions
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* JOURNAL */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Journal</Text>

            <Text style={styles.sectionSubtitle}>
              Your thoughts, memories & moments.
            </Text>
          </View>
        </View>

        <Pressable
          style={styles.journalCard}
          onPress={() => router.push("/journal")}
        >
          <View style={styles.journalLeft}>
            <View style={styles.journalIconBox}>
              <Text style={styles.journalIcon}>📖</Text>
            </View>

            <View style={styles.journalContent}>
              <Text style={styles.journalTitle}>Write your story.</Text>

              <Text style={styles.journalText}>
                Capture today's thoughts, memories, gratitude and everything
                that makes your journey yours.
              </Text>
            </View>
          </View>

          <Text style={styles.journalArrow}>›</Text>
        </Pressable>

        {/* GROWTH AREAS */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Grow every day</Text>

            <Text style={styles.sectionSubtitle}>
              Every part of your life matters.
            </Text>
          </View>
        </View>

        <View style={styles.growthRow}>
          <Pressable
            style={styles.growthCard}
            onPress={() => router.push("/goals")}
          >
            <Text style={styles.growthIcon}>🎯</Text>

            <Text style={styles.growthTitle}>Goals</Text>

            <Text style={styles.growthSubtitle}>Direction</Text>
          </Pressable>

          <Pressable
            style={styles.growthCard}
            onPress={() => router.push("/mood")}
          >
            <Text style={styles.growthIcon}>😊</Text>

            <Text style={styles.growthTitle}>Mood</Text>

            <Text style={styles.growthSubtitle}>Inner world</Text>
          </Pressable>

          <Pressable
            style={styles.growthCard}
            onPress={() => router.push("/analytics")}
          >
            <Text style={styles.growthIcon}>📊</Text>

            <Text style={styles.growthTitle}>Analytics</Text>

            <Text style={styles.growthSubtitle}>Your growth</Text>
          </Pressable>

          <Pressable
            style={styles.growthCard}
            onPress={() => router.push("/nexa-ai")}
          >
            <Text style={styles.growthIcon}>🧠</Text>

            <Text style={styles.growthTitle}>NEXA AI</Text>

            <Text style={styles.growthSubtitle}>Growth intelligence</Text>
          </Pressable>
        </View>

        {/* PERSONAL CONTROLS */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Personal controls</Text>

            <Text style={styles.sectionSubtitle}>
              Shape NEXA around your life.
            </Text>
          </View>
        </View>

        <View style={styles.controlsCard}>
          <Pressable
            style={styles.controlRow}
            onPress={() => router.push("/settings")}
          >
            <View style={[styles.controlIcon, styles.settingsIcon]}>
              <Text style={styles.controlEmoji}>⚙️</Text>
            </View>

            <View style={styles.controlInfo}>
              <Text style={styles.controlTitle}>Settings</Text>

              <Text style={styles.controlSubtitle}>
                Appearance, growth areas and NEXA preferences.
              </Text>
            </View>

            <Text style={styles.controlArrow}>›</Text>
          </Pressable>

          <View style={styles.controlDivider} />

          <Pressable
            style={styles.controlRow}
            onPress={() => router.push("/security")}
          >
            <View style={[styles.controlIcon, styles.securityIcon]}>
              <Text style={styles.controlEmoji}>🔐</Text>
            </View>

            <View style={styles.controlInfo}>
              <Text style={styles.controlTitle}>Privacy & Security</Text>

              <Text style={styles.controlSubtitle}>
                Protect your personal data and app access.
              </Text>
            </View>

            <Text style={styles.controlArrow}>›</Text>
          </Pressable>
        </View>

        {/* COMPLETE CONSISTENCY HISTORY */}

        <View style={styles.analyticsHeader}>
          <View>
            <Text style={styles.sectionTitle}>Consistency trend</Text>

            <Text style={styles.sectionSubtitle}>
              Your complete journey, from the beginning.
            </Text>
          </View>

          <Text style={styles.trendPositive}>{trendDirection}</Text>
        </View>

        <View style={styles.trendSummary}>
          <View style={styles.trendSummaryItem}>
            <Text style={styles.trendSummaryLabel}>ALL-TIME AVG</Text>
            <Text style={styles.trendSummaryValue}>{trendAverage}%</Text>
          </View>

          <View style={styles.trendSummaryDivider} />

          <View style={styles.trendSummaryItem}>
            <Text style={styles.trendSummaryLabel}>BEST DAY</Text>
            <Text style={styles.trendSummaryValue}>{bestTrend}%</Text>
            <Text style={styles.trendSummarySub}>{bestTrendDay}</Text>
          </View>

          <View style={styles.trendSummaryDivider} />

          <View style={styles.trendSummaryItem}>
            <Text style={styles.trendSummaryLabel}>DIRECTION</Text>
            <Text style={styles.trendSummaryValue}>{trendDirection}</Text>
          </View>
        </View>

        <View style={styles.graphArea}>
          <View style={styles.graphLabels}>
            <Text style={styles.graphLabel}>100%</Text>

            <Text style={styles.graphLabel}>75%</Text>

            <Text style={styles.graphLabel}>50%</Text>

            <Text style={styles.graphLabel}>25%</Text>

            <Text style={styles.graphLabel}>0%</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            nestedScrollEnabled
            contentContainerStyle={styles.graphScrollContent}
          >
            <View
              style={[
                styles.graph,
                {
                  width: Math.max(320, trendData.length * 42),
                },
              ]}
            >
              <View style={styles.graphGridLine} />

              <View
                style={[
                  styles.graphGridLine,
                  {
                    top: "25%",
                  },
                ]}
              />

              <View
                style={[
                  styles.graphGridLine,
                  {
                    top: "50%",
                  },
                ]}
              />

              <View
                style={[
                  styles.graphGridLine,
                  {
                    top: "75%",
                  },
                ]}
              />

              <View style={styles.graphBottomLine} />

              <Svg
                width="100%"
                height="100%"
                viewBox={`0 0 ${Math.max(320, trendData.length * 42)} 150`}
                preserveAspectRatio="none"
              >
                <Polyline
                  points={trendData
                    .map((value, index) => {
                      const graphWidth = Math.max(320, trendData.length * 42);
                      const x =
                        trendData.length === 1
                          ? graphWidth / 2
                          : 8 +
                            index *
                              ((graphWidth - 16) / (trendData.length - 1));

                      const y = 125 - (value / 100) * 100;

                      return `${x},${y}`;
                    })
                    .join(" ")}
                  fill="none"
                  stroke={colors.accent}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {trendData.map((value, index) => {
                  const graphWidth = Math.max(320, trendData.length * 42);
                  const x =
                    trendData.length === 1
                      ? graphWidth / 2
                      : 8 +
                        index * ((graphWidth - 16) / (trendData.length - 1));

                  const y = 125 - (value / 100) * 100;

                  return (
                    <Circle
                      key={index}
                      cx={x}
                      cy={y}
                      r={index === trendData.length - 1 ? 5 : 4}
                      fill={colors.accent}
                    />
                  );
                })}
              </Svg>

              <View style={styles.graphDates}>
                {trendDates.map((day, index) => (
                  <Text
                    key={index}
                    style={[
                      styles.graphDate,
                      {
                        width:
                          trendData.length === 1
                            ? 40
                            : Math.max(
                                34,
                                (Math.max(320, trendData.length * 42) - 16) /
                                  (trendData.length - 1),
                              ),
                        textAlign: "center",
                      },
                    ]}
                  >
                    {day}
                  </Text>
                ))}
              </View>
            </View>
          </ScrollView>
        </View>

        {/* PHILOSOPHY */}

        <Text style={styles.philosophy}>
          You decide what matters.
          {"\n"}
          NEXA records your journey.
        </Text>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: NexaColors, isDark: boolean) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      paddingTop: 54,
      paddingHorizontal: 16,
      paddingBottom: 45,
    },

    /* GREETING */

    greeting: {
      marginBottom: 23,
    },

    brand: {
      fontSize: 14,
      fontWeight: "800",
      letterSpacing: 4,
      color: colors.accent,
      marginLeft: 3,
      marginBottom: 8,
    },

    greetingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    greetingText: {
      flex: 1,
      paddingRight: 12,
    },

    title: {
      fontSize: 29,
      lineHeight: 36,
      fontWeight: "800",
      color: colors.text,
    },

    subtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 6,
    },

    profileCircle: {
      width: 45,
      height: 45,
      borderRadius: 23,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    profileText: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.accent,
    },

    /* CONSISTENCY */

    consistencyCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 19,
      marginBottom: 25,
      borderWidth: 1,
      borderColor: colors.border,
    },

    consistencyTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    consistencyInfo: {
      flex: 1,
      paddingRight: 10,
    },

    smallLabel: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.2,
      color: colors.textSecondary,
    },

    consistencyTitle: {
      fontSize: 18,
      lineHeight: 23,
      fontWeight: "800",
      color: colors.text,
      marginTop: 5,
    },

    consistencyDescription: {
      fontSize: 11,
      lineHeight: 16,
      color: colors.textSecondary,
      marginTop: 5,
    },

    consistencyCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    consistencyNumber: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.accent,
    },

    progressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
      overflow: "hidden",
      marginTop: 18,
    },

    progressFill: {
      height: "100%",
      borderRadius: 4,
      backgroundColor: colors.accent,
    },

    consistencyFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 8,
    },

    footerMuted: {
      fontSize: 11,
      color: colors.textSecondary,
    },

    /* SECTION */

    sectionHeader: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      marginBottom: 11,
      paddingHorizontal: 3,
    },

    sectionTitle: {
      fontSize: 19,
      fontWeight: "800",
      color: colors.text,
    },

    sectionSubtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 3,
    },

    viewAll: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.accent,
      marginBottom: 2,
    },

    /* TODAY'S HABITS */

    habitList: {
      gap: 9,
      marginBottom: 25,
    },

    habitCard: {
      minHeight: 70,
      backgroundColor: colors.surface,
      borderRadius: 17,
      paddingHorizontal: 12,
      paddingVertical: 10,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },

    habitCardCompleted: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.border,
    },

    habitIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },

    habitIconCompleted: {
      backgroundColor: colors.accentSoft,
    },

    habitEmoji: {
      fontSize: 22,
    },

    habitInfo: {
      flex: 1,
      marginLeft: 11,
    },

    habitName: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.text,
    },

    habitNameCompleted: {
      color: colors.accent,
    },

    habitCategory: {
      fontSize: 10,
      color: colors.textSecondary,
      marginTop: 3,
    },

    checkCircle: {
      width: 29,
      height: 29,
      borderRadius: 15,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },

    checkCircleCompleted: {
      backgroundColor: colors.accent,
      borderColor: "#6C63FF",
    },

    checkMark: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "800",
    },

    emptyHabitCard: {
      minHeight: 78,
      backgroundColor: colors.surface,
      borderRadius: 17,
      paddingHorizontal: 12,
      paddingVertical: 11,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },

    emptyHabitIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    emptyHabitEmoji: {
      fontSize: 24,
      color: colors.accent,
      fontWeight: "700",
    },

    emptyHabitInfo: {
      flex: 1,
      marginLeft: 11,
      paddingRight: 8,
    },

    emptyHabitTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },

    emptyHabitSubtitle: {
      fontSize: 10,
      lineHeight: 15,
      color: colors.textSecondary,
      marginTop: 3,
    },

    emptyHabitArrow: {
      fontSize: 27,
      color: colors.textMuted,
    },

    /* AFFIRMATION */

    affirmationCard: {
      backgroundColor: isDark ? "#22232C" : "#19191F",
      borderRadius: 24,
      padding: 20,
      minHeight: 205,
      marginBottom: 25,
      justifyContent: "space-between",
    },

    affirmationHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    affirmationLabel: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.4,
      color: "#AAAAB6",
    },

    sparkle: {
      fontSize: 25,
      color: colors.accent,
    },

    affirmationText: {
      fontSize: 20,
      lineHeight: 29,
      fontWeight: "700",
      color: "#FFFFFF",
      marginVertical: 20,
    },

    affirmationFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    dots: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    dot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: "#5D5D68",
    },

    activeDot: {
      width: 16,
      backgroundColor: colors.accent,
    },

    tapText: {
      fontSize: 9,
      color: colors.textSecondary,
    },

    /* VISION */

    visionHeaderActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },

    manageVisionSmall: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
    },

    manageVisionSmallText: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.accent,
    },

    addVisionSmall: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 12,
      backgroundColor: colors.accentSoft,
    },

    addVisionSmallText: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.accent,
    },

    manageVisionCard: {
      backgroundColor: colors.surface,
      borderRadius: 23,
      padding: 15,
      marginBottom: 15,
      borderWidth: 1,
      borderColor: colors.border,
    },

    manageVisionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 13,
    },

    manageVisionTitle: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
    },

    manageVisionSubtitle: {
      fontSize: 10,
      lineHeight: 15,
      color: colors.textSecondary,
      marginTop: 3,
    },

    manageVisionCount: {
      width: 31,
      height: 31,
      borderRadius: 16,
      backgroundColor: colors.accentSoft,
      textAlign: "center",
      textAlignVertical: "center",
      fontSize: 12,
      fontWeight: "800",
      color: colors.accent,
      overflow: "hidden",
    },

    manageStack: {
      gap: 9,
    },

    manageVisionItem: {
      minHeight: 72,
      borderRadius: 16,
      backgroundColor: colors.background,
      padding: 8,
      flexDirection: "row",
      alignItems: "center",
    },

    manageImageFrame: {
      width: 56,
      height: 56,
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: "#E9E9EF",
    },

    manageImage: {
      width: "100%",
      height: "100%",
    },

    manageVisionInfo: {
      flex: 1,
      marginLeft: 10,
    },

    manageVisionNumber: {
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1,
      color: colors.textSecondary,
    },

    manageVisionKeep: {
      fontSize: 10,
      color: colors.accent,
      marginTop: 4,
      fontWeight: "700",
    },

    removeVisionButton: {
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 11,
      backgroundColor: colors.surfaceSecondary,
    },

    removeVisionText: {
      fontSize: 9,
      fontWeight: "800",
      color: colors.textSecondary,
    },

    manageAddButton: {
      alignItems: "center",
      justifyContent: "center",
      marginTop: 12,
      paddingVertical: 10,
      borderRadius: 13,
      backgroundColor: colors.accentSoft,
    },

    manageAddButtonText: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.accent,
    },

    visionEmptyCard: {
      minHeight: 285,
      borderRadius: 26,
      backgroundColor: colors.accentSoft,
      padding: 22,
      marginBottom: 25,
      overflow: "hidden",
      justifyContent: "center",
    },

    visionEmptyDecorOne: {
      position: "absolute",
      width: 190,
      height: 190,
      borderRadius: 95,
      backgroundColor: colors.accentSoft,
      right: -60,
      top: -55,
    },

    visionEmptyDecorTwo: {
      position: "absolute",
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: colors.accentSoft,
      right: 30,
      bottom: -55,
    },

    visionIcon: {
      fontSize: 30,
      color: colors.accent,
      marginBottom: 12,
    },

    visionTitle: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
    },

    visionText: {
      fontSize: 12,
      lineHeight: 19,
      color: colors.textSecondary,
      marginTop: 7,
      maxWidth: 310,
    },

    visionButton: {
      alignSelf: "flex-start",
      marginTop: 18,
      paddingHorizontal: 15,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: colors.accent,
    },

    visionButtonText: {
      fontSize: 11,
      fontWeight: "800",
      color: "#FFFFFF",
    },

    visionReelCard: {
      minHeight: 375,
      borderRadius: 27,
      backgroundColor: isDark ? "#1A1B22" : "#17171D",
      marginBottom: 25,
      paddingTop: 15,
      paddingBottom: 13,
      overflow: "hidden",
    },

    visionReelTop: {
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },

    visionReelLabel: {
      fontSize: 8,
      fontWeight: "800",
      letterSpacing: 1.2,
      color: colors.textMuted,
    },

    visionCount: {
      fontSize: 9,
      fontWeight: "700",
      color: colors.textSecondary,
    },

    reelViewport: {
      height: 305,
      width: "100%",
      overflow: "hidden",
      justifyContent: "center",
    },

    reelTrack: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
    },

    reelSet: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 8,
    },

    visionPhotoFrame: {
      borderRadius: 20,
      overflow: "hidden",
      backgroundColor: "#25252C",
      alignItems: "center",
      justifyContent: "center",
    },

    visionPhoto: {
      width: "100%",
      height: "100%",
    },

    reelLeftFade: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      width: 25,
      backgroundColor: "rgba(23,23,29,0.72)",
    },

    reelRightFade: {
      position: "absolute",
      right: 0,
      top: 0,
      bottom: 0,
      width: 25,
      backgroundColor: "rgba(23,23,29,0.72)",
    },

    visionReelBottom: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      marginTop: 10,
    },

    reelIndicator: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },

    reelIndicatorActive: {
      width: 18,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.accent,
    },

    reelIndicatorInactive: {
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: "#575761",
    },

    addVisionButton: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
    },

    addVisionButtonText: {
      fontSize: 9,
      fontWeight: "800",
      color: colors.accent,
    },

    /* JOURNAL */

    journalCard: {
      minHeight: 125,
      backgroundColor: isDark ? colors.surface : "#FFFDF8",
      borderRadius: 22,
      paddingHorizontal: 17,
      paddingVertical: 16,
      marginBottom: 25,
      borderWidth: 1,
      borderColor: isDark ? colors.border : "#EEE8DC",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    journalLeft: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
    },

    journalIconBox: {
      width: 54,
      height: 54,
      borderRadius: 16,
      backgroundColor: isDark ? colors.surfaceSecondary : "#F1E8D8",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 13,
    },

    journalIcon: {
      fontSize: 26,
    },

    journalContent: {
      flex: 1,
    },

    journalTitle: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
    },

    journalText: {
      fontSize: 10,
      lineHeight: 15,
      color: colors.textSecondary,
      marginTop: 4,
    },

    journalArrow: {
      fontSize: 28,
      color: colors.textSecondary,
      marginLeft: 8,
    },

    /* GROWTH */

    growthRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 9,
      marginBottom: 27,
    },

    growthCard: {
      width: "48%",
      minHeight: 108,
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },

    growthIcon: {
      fontSize: 21,
      marginBottom: 8,
    },

    growthTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },

    growthSubtitle: {
      fontSize: 9,
      color: colors.textSecondary,
      marginTop: 3,
    },

    /* PERSONAL CONTROLS */

    controlsCard: {
      backgroundColor: colors.surface,
      borderRadius: 22,
      marginBottom: 27,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
    },

    controlRow: {
      minHeight: 78,
      paddingHorizontal: 13,
      paddingVertical: 11,
      flexDirection: "row",
      alignItems: "center",
    },

    controlIcon: {
      width: 46,
      height: 46,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
    },

    settingsIcon: {
      backgroundColor: colors.accentSoft,
    },

    notificationIcon: {
      backgroundColor: "#FFF1D9",
    },

    securityIcon: {
      backgroundColor: "#E5F5EC",
    },

    controlEmoji: {
      fontSize: 21,
    },

    controlInfo: {
      flex: 1,
      marginLeft: 11,
      paddingRight: 8,
    },

    controlTitle: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.text,
    },

    controlSubtitle: {
      fontSize: 10,
      lineHeight: 15,
      color: colors.textSecondary,
      marginTop: 3,
    },

    controlArrow: {
      fontSize: 27,
      color: colors.textMuted,
    },

    controlDivider: {
      height: 1,
      marginLeft: 70,
      backgroundColor: colors.border,
    },

    /* ANALYTICS */

    analyticsHeader: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      marginBottom: 10,
      paddingHorizontal: 3,
    },

    trendPositive: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.accent,
      marginBottom: 2,
    },

    trendSummary: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      minHeight: 86,
      paddingHorizontal: 8,
      paddingVertical: 13,
      marginBottom: 13,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
    },

    trendSummaryItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },

    trendSummaryLabel: {
      fontSize: 8,
      fontWeight: "800",
      letterSpacing: 0.8,
      color: colors.textMuted,
    },

    trendSummaryValue: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
      marginTop: 5,
    },

    trendSummarySub: {
      fontSize: 8,
      color: colors.textSecondary,
      marginTop: 2,
    },

    trendSummaryDivider: {
      width: 1,
      height: 38,
      backgroundColor: "#EEEEF3",
    },

    graphArea: {
      height: 190,
      flexDirection: "row",
      marginBottom: 10,
    },

    graphLabels: {
      width: 38,
      justifyContent: "space-between",
      paddingBottom: 24,
    },

    graphLabel: {
      fontSize: 8,
      color: colors.textMuted,
    },

    graphScrollContent: {
      paddingRight: 4,
    },

    graph: {
      height: 165,
      position: "relative",
      marginLeft: 5,
    },

    graphGridLine: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height: 1,
      backgroundColor: "#E9E9F0",
    },

    graphBottomLine: {
      position: "absolute",
      left: 0,
      right: 0,
      top: "100%",
      height: 1,
      backgroundColor: "#E9E9F0",
    },

    graphDates: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: -20,
      flexDirection: "row",
      justifyContent: "space-between",
    },

    graphDate: {
      fontSize: 8,
      color: colors.textMuted,
    },

    /* FOOTER */

    philosophy: {
      textAlign: "center",
      fontSize: 10,
      lineHeight: 17,
      color: colors.textMuted,
      marginTop: 30,
    },
  });
