import { calculateAge } from '../lib/helpers';
import type { Profile } from '../types/models';

export interface MatchBreakdown {
  score: number;
  criteria: {
    age: number;
    education: number;
    religion: number;
    location: number;
    maritalStatus: number;
    profession: number;
    family: number;
    height: number;
  };
}

function scoreDirectional(seeker: Profile, candidate: Profile): MatchBreakdown {
  const pref = seeker.partnerPreferences;
  const candidateAge = calculateAge(candidate.basicInfo.dateOfBirth);

  // 1. Age Compatibility (20%)
  let age = 20;
  if (pref?.minAge && pref?.maxAge) {
    if (candidateAge >= pref.minAge && candidateAge <= pref.maxAge) {
      age = 20;
    } else {
      const dist = Math.min(Math.abs(candidateAge - pref.minAge), Math.abs(candidateAge - pref.maxAge));
      age = Math.max(4, 20 - dist * 4);
    }
  }

  // 2. Education (15%)
  let education = 12;
  if (pref?.education?.length) {
    const candEdu = `${candidate.education.highestEducation} ${candidate.education.qualification}`.toLowerCase();
    const matched = pref.education.some(
      (e) => e.toLowerCase() === 'any' || candEdu.includes(e.toLowerCase().split(' ')[0]),
    );
    education = matched ? 15 : 7;
  }

  // 3. Religion (15%)
  let religion = 15;
  if (pref?.religion && pref.religion.toLowerCase() !== 'any') {
    religion =
      candidate.basicInfo.religion.toLowerCase() === pref.religion.toLowerCase() ? 15 : 2;
  }

  // 4. Location / District (10%)
  let location = 8;
  if (pref?.districts?.length) {
    const matched = pref.districts.some(
      (d) => d.toLowerCase() === 'any' || d.toLowerCase() === candidate.basicInfo.district.toLowerCase(),
    );
    location = matched ? 10 : 4;
  }

  // 5. Marital Status (10%)
  let maritalStatus = 10;
  if (pref?.maritalStatus?.length) {
    const matched = pref.maritalStatus.some(
      (m) => m.toLowerCase() === 'any' || m.toLowerCase() === candidate.basicInfo.maritalStatus.toLowerCase(),
    );
    maritalStatus = matched ? 10 : 3;
  }

  // 6. Profession (10%)
  let profession = 8;
  if (pref?.profession?.length) {
    const candProf = candidate.profession.occupation.toLowerCase();
    const matched = pref.profession.some(
      (p) => p.toLowerCase() === 'any' || candProf.includes(p.toLowerCase().split(' ')[0]),
    );
    profession = matched ? 10 : 5;
  }

  // 7. Family Background (10%)
  let family = 8;
  if (pref?.familyBackground && pref.familyBackground.toLowerCase() !== 'any') {
    const candFam = `${candidate.family.financialStatus} ${candidate.family.familyValues}`.toLowerCase();
    family = candFam.includes(pref.familyBackground.toLowerCase().split(' ')[0]) ? 10 : 5;
  }

  // 8. Height (10%)
  let height = 10;
  const candH = candidate.basicInfo.heightCm || 165;
  if (pref?.minHeightCm && pref?.maxHeightCm) {
    if (candH >= pref.minHeightCm && candH <= pref.maxHeightCm) {
      height = 10;
    } else {
      const diff = Math.min(Math.abs(candH - pref.minHeightCm), Math.abs(candH - pref.maxHeightCm));
      height = Math.max(3, 10 - Math.round(diff / 3));
    }
  }

  const score = Math.min(99, Math.max(40, age + education + religion + location + maritalStatus + profession + family + height));
  return {
    score,
    criteria: { age, education, religion, location, maritalStatus, profession, family, height },
  };
}

export const MatchingService = {
  calculateCompatibility(userProfile: Profile | null, candidateProfile: Profile): MatchBreakdown {
    if (!userProfile) {
      return {
        score: 78,
        criteria: {
          age: 16,
          education: 12,
          religion: 15,
          location: 8,
          maritalStatus: 10,
          profession: 6,
          family: 6,
          height: 5,
        },
      };
    }

    // Two-way compatibility: 60% viewer's preference + 40% candidate's preference
    const forward = scoreDirectional(userProfile, candidateProfile);
    const reverse = scoreDirectional(candidateProfile, userProfile);
    const combinedScore = Math.round(forward.score * 0.6 + reverse.score * 0.4);

    return {
      score: Math.min(99, Math.max(45, combinedScore)),
      criteria: forward.criteria,
    };
  },
};
