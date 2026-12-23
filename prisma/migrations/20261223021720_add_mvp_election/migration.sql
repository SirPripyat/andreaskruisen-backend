-- CreateEnum
CREATE TYPE "MvpElectionStage" AS ENUM ('NOMINATION', 'VOTING', 'CLOSED');

-- CreateEnum
CREATE TYPE "MvpNomineeSource" AS ENUM ('INDEX', 'COACHES');

-- CreateTable
CREATE TABLE "MvpElection" (
    "id" UUID NOT NULL,
    "tournamentId" UUID NOT NULL,
    "stage" "MvpElectionStage" NOT NULL DEFAULT 'NOMINATION',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "votingStartedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "MvpElection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MvpCandidate" (
    "id" UUID NOT NULL,
    "electionId" UUID NOT NULL,
    "playerId" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "indexRank" INTEGER NOT NULL,
    "indexScore" INTEGER NOT NULL,
    "goals" INTEGER NOT NULL,
    "assists" INTEGER NOT NULL,
    "knockoutContributions" INTEGER NOT NULL,
    "cleanSheets" INTEGER NOT NULL,
    "isChampion" BOOLEAN NOT NULL,
    "isRunnerUp" BOOLEAN NOT NULL,
    "games" INTEGER NOT NULL,
    "nomineeSource" "MvpNomineeSource",

    CONSTRAINT "MvpCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MvpNomination" (
    "id" UUID NOT NULL,
    "electionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "candidateId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MvpNomination_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MvpVote" (
    "id" UUID NOT NULL,
    "electionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "candidateId" UUID NOT NULL,
    "rank" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MvpVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MvpElection_tournamentId_key" ON "MvpElection"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "MvpCandidate_electionId_playerId_key" ON "MvpCandidate"("electionId", "playerId");

-- CreateIndex
CREATE UNIQUE INDEX "MvpNomination_electionId_userId_key" ON "MvpNomination"("electionId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "MvpVote_electionId_userId_rank_key" ON "MvpVote"("electionId", "userId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "MvpVote_electionId_userId_candidateId_key" ON "MvpVote"("electionId", "userId", "candidateId");

-- AddForeignKey
ALTER TABLE "MvpElection" ADD CONSTRAINT "MvpElection_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpCandidate" ADD CONSTRAINT "MvpCandidate_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "MvpElection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpCandidate" ADD CONSTRAINT "MvpCandidate_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpCandidate" ADD CONSTRAINT "MvpCandidate_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "MvpElection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpNomination" ADD CONSTRAINT "MvpNomination_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "MvpCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "MvpElection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "MvpCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
