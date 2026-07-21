import type { AttendanceType, LogbookEntry, StudentAttendanceRecord, SafeUser } from "@logbook/shared";

const DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/1528976497111728258/dMTSfFWPyvmdF2R4ATd2U1z_d_v2QreWGlxqogqFog7GqnWmYfG4Xa80IpdPGCG1YU7n";

type DiscordField = {
  name: string;
  value: string;
  inline?: boolean;
};

type DiscordEmbed = {
  title: string;
  color: number;
  timestamp: string;
  fields: DiscordField[];
};

function formatDateTime(value: number) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function normalizeValue(value: string | number | boolean | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  return String(value);
}

function trimField(value: string, maxLength = 1024) {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1)}…`;
}

async function postDiscordWebhook(embed: DiscordEmbed) {
  const res = await fetch(DISCORD_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      embeds: [
        {
          ...embed,
          fields: embed.fields.map((field) => ({
            ...field,
            value: trimField(field.value),
          })),
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Discord webhook request failed with status ${res.status}`);
  }
}

export async function sendAttendanceWebhook(user: SafeUser, record: StudentAttendanceRecord) {
  const attendanceLabel: Record<AttendanceType, string> = {
    masuk: "Presensi Masuk",
    keluar: "Presensi Pulang",
  };

  await postDiscordWebhook({
    title: attendanceLabel[record.tipe],
    color: record.statusValid ? 0x16a34a : 0xdc2626,
    timestamp: new Date(record.waktu).toISOString(),
    fields: [
      { name: "Nama", value: user.nama, inline: true },
      { name: "Email", value: user.email, inline: true },
      { name: "Status", value: record.statusValid ? "Valid" : "Di luar radius", inline: true },
      { name: "Waktu", value: formatDateTime(record.waktu), inline: false },
      { name: "Kantor", value: normalizeValue(record.officeNama), inline: true },
      { name: "Radius Kantor", value: `${record.officeRadiusMeter} meter`, inline: true },
      { name: "Jarak dari Kantor", value: `${record.jarakMeter} meter`, inline: true },
      { name: "Latitude", value: String(record.latitude), inline: true },
      { name: "Longitude", value: String(record.longitude), inline: true },
    ],
  });
}

export async function sendLogbookWebhook(user: SafeUser, entry: LogbookEntry) {
  await postDiscordWebhook({
    title: "Logbook Baru",
    color: 0x2563eb,
    timestamp: new Date(entry.createdAt).toISOString(),
    fields: [
      { name: "Nama", value: user.nama, inline: true },
      { name: "Email", value: user.email, inline: true },
      { name: "Status", value: entry.status, inline: true },
      { name: "Tanggal", value: entry.tanggal, inline: true },
      { name: "Jam Mulai", value: normalizeValue(entry.jamMulai), inline: true },
      { name: "Jam Selesai", value: normalizeValue(entry.jamSelesai), inline: true },
      { name: "Kegiatan", value: normalizeValue(entry.kegiatan), inline: false },
      { name: "Kendala", value: normalizeValue(entry.kendala), inline: false },
      { name: "Solusi", value: normalizeValue(entry.solusi), inline: false },
      { name: "Output", value: normalizeValue(entry.output), inline: false },
    ],
  });
}
