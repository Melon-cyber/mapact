/**
 * Hackathon + School Crunch: хакатон-спринт параллельно с двумя контрольными, 6.0 ч сна.
 * При защищённых 8.0 ч сна часов не хватает: решатель доказывает дефицит и предлагает
 * сокращения (спека 2, пресет 3; AC-5).
 */
import type { Preset } from "../contracts/preset";
import { blocks, busy } from "./build";

export const hackathonSchoolCrunch: Preset = {
  id: "hackathon-school-crunch",
  title: "Hackathon + School Crunch",
  summary:
    "A hackathon build week alongside two school tests and a robotics club, on 6 hours of sleep.",
  horizonDays: 5,
  tasks: [
    {
      id: "algebra",
      title: "Algebra II test",
      subject: "Algebra II",
      requiredHours: 5,
      cognitiveType: "deep",
      priority: 5,
      deadlineDay: 2,
      isExam: true,
    },
    {
      id: "chemistry",
      title: "Chemistry unit test",
      subject: "Chemistry",
      requiredHours: 4,
      cognitiveType: "review",
      priority: 5,
      deadlineDay: 3,
      isExam: true,
    },
    {
      id: "reading-log",
      title: "English reading log",
      subject: "English",
      requiredHours: 2,
      cognitiveType: "admin",
      priority: 2,
      deadlineDay: 4,
      isExam: false,
    },
    {
      id: "mvp-build",
      title: "Hackathon MVP build",
      subject: "Hackathon",
      requiredHours: 14,
      cognitiveType: "deep",
      priority: 4,
      deadlineDay: 5,
      isExam: false,
    },
    {
      id: "demo-video",
      title: "Demo video and submission write-up",
      subject: "Hackathon",
      requiredHours: 3,
      cognitiveType: "review",
      priority: 3,
      deadlineDay: 5,
      isExam: false,
    },
    {
      id: "pitch-slides",
      title: "Pitch slides polish",
      subject: "Hackathon",
      requiredHours: 2,
      cognitiveType: "review",
      priority: 2,
      deadlineDay: 5,
      isExam: false,
    },
  ],
  fixedBusyWindows: [
    ...busy([0, 1, 2, 3, 4], "08:00", "15:00", "School"),
    ...busy([1, 3], "16:00", "18:00", "Robotics club"),
  ],
  initialConfig: { sleepHours: 6, dailyCapHours: 4.5, chronotype: "night_owl" },
  initialBlocks: [
    ...blocks("algebra", 0, "15:30", "17:00"),
    ...blocks("mvp-build", 0, "19:00", "24:00"),
    ...blocks("algebra", 1, "19:00", "21:30"),
    ...blocks("mvp-build", 1, "22:00", "24:00"),
    ...blocks("algebra", 2, "07:00", "08:00"),
    ...blocks("chemistry", 2, "15:30", "18:00"),
    ...blocks("mvp-build", 2, "19:30", "24:00"),
    ...blocks("chemistry", 3, "07:00", "08:00"),
    ...blocks("reading-log", 3, "18:30", "19:30"),
    ...blocks("mvp-build", 3, "20:00", "24:00"),
    ...blocks("reading-log", 4, "15:30", "16:30"),
    ...blocks("demo-video", 4, "17:00", "20:00"),
    ...blocks("pitch-slides", 4, "20:00", "22:00"),
    ...blocks("mvp-build", 4, "22:00", "24:00"),
  ],
};
