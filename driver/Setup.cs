using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Windows.Forms;

namespace IpiritDriverSetup
{
    static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            bool silent = args.Length > 0 && args[0] == "--silent";
            string message;
            int code;
            try
            {
                message = Run(out code);
            }
            catch (Exception ex)
            {
                message = ex.Message;
                code = 1;
            }

            if (!silent)
            {
                MessageBoxIcon icon = code == 0 ? MessageBoxIcon.Information : MessageBoxIcon.Error;
                MessageBox.Show(message, "Ipirit iPRT Driver Setup", MessageBoxButtons.OK, icon);
            }

            return code;
        }

        static string Run(out int code)
        {
            string dir = Path.Combine(Path.GetTempPath(), "IpiritDriverSetup");
            if (Directory.Exists(dir)) Directory.Delete(dir, true);
            Directory.CreateDirectory(dir);

            Assembly asm = Assembly.GetExecutingAssembly();
            foreach (string name in asm.GetManifestResourceNames())
            {
                using (Stream input = asm.GetManifestResourceStream(name))
                using (FileStream output = File.Create(Path.Combine(dir, name)))
                {
                    input.CopyTo(output);
                }
            }

            string script = Path.Combine(dir, "install.ps1");
            if (!File.Exists(script))
            {
                code = 1;
                return "The setup package is missing install.ps1.";
            }

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = "powershell.exe";
            psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -File \"" + script + "\"";
            psi.WorkingDirectory = dir;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;

            StringBuilder stdout = new StringBuilder();
            StringBuilder stderr = new StringBuilder();
            using (Process process = new Process())
            {
                process.StartInfo = psi;
                process.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
                {
                    if (e.Data != null) lock (stdout) stdout.AppendLine(e.Data);
                };
                process.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
                {
                    if (e.Data != null) lock (stderr) stderr.AppendLine(e.Data);
                };
                process.Start();
                process.BeginOutputReadLine();
                process.BeginErrorReadLine();
                process.WaitForExit();
                code = process.ExitCode;
            }

            try { Directory.Delete(dir, true); } catch { }

            string text = stdout.ToString().Trim();
            if (text.Length == 0) text = stderr.ToString().Trim();
            if (text.Length == 0) text = "Driver setup finished with no message (exit " + code + ").";
            return text;
        }
    }
}
