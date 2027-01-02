import { useState } from 'react';
import { HeartHandshake, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  getCompletedAgeYearsFromDob,
  getEligibleCaregiverDependents,
  isChildDependentRelationship,
  isDependentEligibleForModule,
} from '../../lib/domainLogic';
import { isValidDobIso } from '../../lib/validation';
import { formatRelationship, t } from '../../lib/i18n';
import type { FamilyDependent, ModuleId } from '../../types';
import { BottomSheet, Button, Card, Input, Select } from './Primitives';
import {
  FamilyAvatarSwitcher,
  relationshipToAvatarVariant,
  type FamilyAvatarItem,
} from './FamilyAvatarSwitcher';

interface ModulePersonBarProps {
  moduleId: ModuleId;
  selectedPersonId: string;
  onSelectPerson: (personId: string) => void;
  allowSelf: boolean;
  emptyPromptTitle?: string;
  emptyPromptDesc?: string;
  defaultRelationship?: 'spouse' | 'child' | 'parent' | 'relative';
  requireFemale?: boolean;
}

export function ModulePersonBar({
  moduleId,
  selectedPersonId,
  onSelectPerson,
  allowSelf,
  emptyPromptTitle,
  emptyPromptDesc,
  defaultRelationship = 'spouse',
  requireFemale = false,
}: ModulePersonBarProps) {
  const { language, user, dependents, setDependents, showToast } = useApp();
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const safeDefaultRel = requireFemale && defaultRelationship === 'child' ? 'spouse' : defaultRelationship;
  const [relationship, setRelationship] = useState(safeDefaultRel);
  const [sex, setSex] = useState<'female' | 'male' | 'other'>(requireFemale ? 'female' : 'female');
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState('');

  const eligible = getEligibleCaregiverDependents(dependents, moduleId);

  const openAddSheet = () => {
    setName('');
    setDob('');
    setRelationship(safeDefaultRel);
    setSex(requireFemale ? 'female' : 'female');
    setAuthorized(false);
    setError('');
    setAddOpen(true);
  };

  const handleSaveMember = () => {
    if (!name.trim()) {
      setError(language === 'bn' ? 'সদস্যের নাম লিখুন।' : 'Enter member name.');
      return;
    }
    if (requireFemale && !dob) {
      setError(
        language === 'bn'
          ? 'যোগ্যতা যাচাই করতে জন্মতারিখ দিন।'
          : 'Enter date of birth to confirm eligibility for this tracker.'
      );
      return;
    }
    if (dob && !isValidDobIso(dob)) {
      setError(language === 'bn' ? 'সঠিক জন্ম তারিখ দিন।' : 'Enter a valid date of birth.');
      return;
    }
    if (!authorized) {
      setError(
        language === 'bn'
          ? 'সম্মতি ও দায়িত্বশীলতার বিষয়টি নিশ্চিত করুন।'
          : 'Confirm consent/authorization to track this profile.'
      );
      return;
    }

    const newId = `dep-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const targetSex: 'female' | 'male' | 'other' = requireFemale ? 'female' : sex;
    const ageYears = dob ? getCompletedAgeYearsFromDob(dob) : null;
    const isChild =
      (isChildDependentRelationship(relationship) && (ageYears === null || ageYears < 18)) ||
      (ageYears !== null && ageYears < 18);
    const candidateDep: FamilyDependent = {
      id: newId,
      kind: 'dependent',
      name: name.trim(),
      relationship,
      dob: dob || '',
      sex: targetSex,
      authorizedNote:
        relationship === 'spouse'
          ? language === 'bn'
            ? 'জীবনসঙ্গীর সম্মতিসহ ট্র্যাকিং'
            : 'Tracked with spouse consent'
          : language === 'bn'
          ? 'অনুমোদিত পারিবারিক অভিভাবক'
          : 'Authorized family caregiver',
      enabledModules: isChild
        ? ['MOD-01', 'MOD-06']
        : targetSex === 'female' && ageYears !== null && ageYears >= 18
        ? ['MOD-01', 'MOD-02', 'MOD-04', 'MOD-05']
        : ['MOD-01'],
      vaccineCount: 0,
      reportCount: 0,
    };

    if (requireFemale && !isDependentEligibleForModule(candidateDep, moduleId)) {
      setError(
        language === 'bn'
          ? 'এই জন্মতারিখ বা সম্পর্কের জন্য এই ব্যক্তিগত ট্র্যাকারটি প্রযোজ্য নয়। অনুগ্রহ করে সঠিক প্রাপ্তবয়স্ক প্রোফাইল দিন।'
          : 'This tracker is not applicable for the entered date of birth or relationship. Please provide an eligible adult profile.'
      );
      return;
    }

    const newDep = candidateDep;

    setDependents((prev) => [newDep, ...prev]);
    onSelectPerson(newId);
    setAddOpen(false);
    showToast(
      language === 'bn'
        ? `${newDep.name}-এর জন্য আলাদা ট্র্যাকার চালু হয়েছে`
        : `Separate tracker created for ${newDep.name}`,
      'success'
    );
  };

  const avatarItems: FamilyAvatarItem[] = [
    ...(allowSelf
      ? [
          {
            id: 'self',
            name: user?.name || (language === 'bn' ? 'নিজের' : 'Self'),
            roleLabel: language === 'bn' ? 'নিজের জন্য' : 'Self',
            variant: relationshipToAvatarVariant(undefined, true),
            sex: user?.sex,
            statusDotClass:
              moduleId === 'MOD-02' ? 'bg-[#D95F5F]' : 'bg-[#0E7C7B]',
          },
        ]
      : []),
    ...eligible.map((d) => ({
      id: d.id,
      name: d.name,
      roleLabel: formatRelationship(d.relationship, language),
      variant: relationshipToAvatarVariant(d.relationship, false),
      sex: d.sex,
      statusDotClass:
        moduleId === 'MOD-02' ? 'bg-[#C46F95]' : 'bg-[#0E7C7B]',
    })),
  ];

  const showEmptyOtherCard = !allowSelf && eligible.length === 0;

  return (
    <>
      {showEmptyOtherCard ? (
        <Card className="border-[#C9DCEC] bg-[#EFF6FB] p-4 sm:p-5 space-y-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#064E7B] border border-[#D4E4F1]">
              <HeartHandshake className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="text-sm font-bold text-[#1F1F1F]">
                {emptyPromptTitle ||
                  (language === 'bn'
                    ? 'স্ত্রী বা পরিবারের সদস্যের জন্য ট্র্যাক করুন'
                    : 'Track for your wife or family member')}
              </h3>
              <p className="text-xs leading-relaxed text-[#425466]">
                {emptyPromptDesc ||
                  (language === 'bn'
                    ? 'আপনার ব্যক্তিগত প্রোফাইলে এই ট্র্যাকারটি প্রযোজ্য নয়। স্ত্রী বা অনুমোদিত নারী সদস্য যুক্ত করলে তার আলাদা ট্র্যাকার ও একই বিস্তারিত বিশ্লেষণ দেখতে পারবেন।'
                    : 'This tracker is hidden for male personal profiles. Add your wife or an authorized female family member to view the exact same tracker separately for her.')}
              </p>
            </div>
          </div>
          <Button size="sm" onClick={openAddSheet}>
            <UserPlus className="h-4 w-4" />
            <span>
              {defaultRelationship === 'spouse'
                ? language === 'bn'
                  ? 'স্ত্রী / জীবনসঙ্গী যুক্ত করুন'
                  : 'Add wife / spouse'
                : language === 'bn'
                ? 'পরিবারের সদস্য যুক্ত করুন'
                : 'Add family member'}
            </span>
          </Button>
        </Card>
      ) : (
        <FamilyAvatarSwitcher
          items={avatarItems}
          selectedId={selectedPersonId}
          onSelect={onSelectPerson}
          onAdd={openAddSheet}
          addLabel={
            defaultRelationship === 'spouse' && user?.sex === 'male'
              ? language === 'bn'
                ? 'স্ত্রী যুক্ত'
                : 'Add wife'
              : language === 'bn'
              ? 'সদস্য'
              : 'Add'
          }
          addAriaLabel={
            defaultRelationship === 'spouse' && user?.sex === 'male'
              ? language === 'bn'
                ? 'স্ত্রী যুক্ত করুন'
                : 'Add wife'
              : language === 'bn'
              ? 'সদস্য যুক্ত করুন'
              : 'Add member'
          }
          selectId={`person-select-${moduleId}`}
          selectLabel={language === 'bn' ? 'যার তথ্য দেখছেন' : 'Selected person'}
        />
      )}

      <BottomSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={
          defaultRelationship === 'spouse' && user?.sex === 'male'
            ? language === 'bn'
              ? 'স্ত্রী / জীবনসঙ্গীর প্রোফাইল যুক্ত করুন'
              : 'Add wife / spouse profile'
            : language === 'bn'
            ? 'পরিবারের সদস্য যুক্ত করুন'
            : 'Add family member'
        }
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setAddOpen(false)}>
              {t('cancel', language)}
            </Button>
            <Button fullWidth onClick={handleSaveMember}>
              {language === 'bn' ? 'যুক্ত ও চালু করুন' : 'Add & start'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <p className="text-xs leading-relaxed text-[#52555A]">
            {language === 'bn'
              ? 'এই ব্যক্তির সমস্ত স্বাস্থ্য তথ্য, পিরিয়ড লগ, গর্ভাবস্থার তারিখ ও চেকআপ সম্পূর্ণ আলাদা রেকর্ডে সংরক্ষিত থাকবে।'
              : 'All cycle logs, pregnancy dates, appointments, and reminders for this person are stored separately from your own profile.'}
          </p>
          <Input
            label={
              defaultRelationship === 'spouse' && user?.sex === 'male'
                ? language === 'bn'
                  ? 'স্ত্রীর নাম *'
                  : "Wife's / spouse's name *"
                : language === 'bn'
                ? 'সদস্যের নাম *'
                : 'Member name *'
            }
            placeholder={language === 'bn' ? 'যেমন: ফারজানা আক্তার' : 'e.g. Farzana Akter'}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
          />
          <Select
            label={language === 'bn' ? 'সম্পর্ক' : 'Relationship'}
            value={relationship}
            onChange={(val) => setRelationship(val as 'spouse' | 'child' | 'parent' | 'relative')}
            options={[
              { value: 'spouse', label: formatRelationship('spouse', language) },
              ...(!requireFemale
                ? [{ value: 'child', label: formatRelationship('child', language) }]
                : []),
              { value: 'parent', label: formatRelationship('parent', language) },
              { value: 'relative', label: formatRelationship('relative', language) },
            ]}
          />
          {!requireFemale && (
            <Select
              label={language === 'bn' ? 'লিঙ্গ' : 'Sex'}
              value={sex}
              onChange={(val) => setSex(val as 'female' | 'male' | 'other')}
              options={[
                { value: 'female', label: language === 'bn' ? 'নারী' : 'Female' },
                { value: 'male', label: language === 'bn' ? 'পুরুষ' : 'Male' },
                { value: 'other', label: language === 'bn' ? 'অন্যান্য' : 'Other' },
              ]}
            />
          )}
          <Input
            label={
              requireFemale
                ? language === 'bn'
                  ? 'জন্ম তারিখ *'
                  : 'Date of birth *'
                : language === 'bn'
                ? 'জন্ম তারিখ (ঐচ্ছিক)'
                : 'Date of birth (optional)'
            }
            type="date"
            required={requireFemale}
            value={dob}
            onChange={(e) => {
              setDob(e.target.value);
              setError('');
            }}
          />
          <label className="flex min-h-[44px] items-start gap-2.5 rounded-xl border border-[#DCE6F0] bg-[#F5F9FC] p-3 text-xs text-[#2C3E50] cursor-pointer">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(e) => {
                setAuthorized(e.target.checked);
                setError('');
              }}
              className="mt-0.5 h-4 w-4 accent-[#064E7B]"
            />
            <span>
              {requireFemale
                ? language === 'bn'
                  ? 'তার সম্মতিতে এবং কেবল তার স্বাস্থ্যের যত্ন ও স্মরণিকার জন্য এই তথ্য সংরক্ষণ করছি।'
                  : 'I am saving this profile with her consent solely for care tracking and reminders.'
                : language === 'bn'
                ? 'সংশ্লিষ্ট ব্যক্তির সম্মতিতে বা অনুমোদিত অভিভাবক হিসেবে কেবল স্বাস্থ্য যত্ন ও স্মরণিকার জন্য এই তথ্য সংরক্ষণ করছি।'
                : 'I am saving this profile with consent or caregiver authority solely for care tracking and reminders.'}
            </span>
          </label>
          {error && (
            <p role="alert" className="text-xs font-semibold text-[#9B2C27]">
              {error}
            </p>
          )}
        </div>
      </BottomSheet>
    </>
  );
}
