import prisma from "../src/config/prisma.js";

async function main() {
  const roadmap = await prisma.roadmap.create({
  data: {
    title: "Backend Developer",
    description: "Complete roadmap to become a Backend Developer.",
  },
});

console.log("Roadmap created:", roadmap);

const subjects = await Promise.all([
  prisma.subject.create({
    data: {
      title: "JavaScript",
      description: "Learn JavaScript fundamentals and advanced concepts.",
      roadmapId: roadmap.id,
    },
  }),

  prisma.subject.create({
    data: {
      title: "Node.js",
      description: "Learn server-side development with Node.js.",
      roadmapId: roadmap.id,
    },
  }),

  prisma.subject.create({
    data: {
      title: "PostgreSQL",
      description: "Learn relational databases and SQL.",
      roadmapId: roadmap.id,
    },
  }),
]);

console.log("Subjects created:", subjects);

const javascriptSubject = subjects[0];

const chapters = await Promise.all([
  prisma.chapter.create({
    data: {
      title: "JavaScript Fundamentals",
      description: "Learn the core concepts of JavaScript.",
      subjectId: javascriptSubject.id,
    },
  }),

  prisma.chapter.create({
    data: {
      title: "Advanced JavaScript",
      description: "Learn advanced JavaScript concepts.",
      subjectId: javascriptSubject.id,
    },
  }),
]);

console.log("Chapters created:", chapters);

const fundamentalsChapter = chapters[0];

const topics = await Promise.all([
  prisma.topic.create({
    data: {
      title: "Variables (var, let, const)",
      description: "Understand JavaScript variables.",
      chapterId: fundamentalsChapter.id,
    },
  }),

  prisma.topic.create({
    data: {
      title: "Data Types",
      description: "Learn primitive and non-primitive data types.",
      chapterId: fundamentalsChapter.id,
    },
  }),

  prisma.topic.create({
    data: {
      title: "Operators",
      description: "Learn JavaScript operators.",
      chapterId: fundamentalsChapter.id,
    },
  }),
]);

console.log("Topics created:", topics);

}

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

